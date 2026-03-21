"""
app.py — Flask server for FinSight AI.

Exposes a Server-Sent Events (SSE) endpoint that streams live progress
from each specialized analysis agent to the React frontend. Agents run
sequentially; results are broadcast as each one completes.

Endpoints:
  GET /api/health             — liveness probe
  GET /api/analyze/<symbol>   — SSE stream of agent results
"""

import json
import os
import sys
import time

from flask import Flask, Response, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

# Load .env from the project root (one level above backend/)
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

# Add backend directory to path so agents and data modules resolve correctly
sys.path.insert(0, os.path.dirname(__file__))

# Import data fetchers
from data.finnhub import (
    get_quote,
    get_overview,
    get_news,
    get_technical_indicators,
    get_daily_prices,
)

# Import all agents
from agents import (
    market_agent,
    news_agent,
    sentiment_agent,
    technical_agent,
    fundamental_agent,
    bull_agent,
    bear_agent,
    verdict_agent,
)

# Import cache utilities
import cache as cache_module

app = Flask(__name__)
CORS(app, origins=[
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://*.vercel.app",    # your Vercel frontend
    os.getenv("FRONTEND_URL", ""),  # set this in Railway env vars
])


# ---------------------------------------------------------------------------
# Helper utilities
# ---------------------------------------------------------------------------

def _sse_event(payload: dict) -> str:
    """
    Format a dict as a Server-Sent Event string.

    Args:
        payload: Dict to serialize as JSON and send to the client.

    Returns:
        SSE-formatted string with 'data:' prefix and double newline.
    """
    return f"data: {json.dumps(payload)}\n\n"


def _fetch_all_data(symbol: str) -> dict:
    """
    Fetch all required Finnhub data for a symbol in one place.

    Each call is individually wrapped in try/except so a single API
    failure does not block the entire analysis.

    Args:
        symbol: The stock ticker to fetch data for.

    Returns:
        Dict with keys: quote, overview, news, technicals, daily_prices,
        sma_50, sma_200, current_vs_sma50, current_vs_sma200.
        On error, the relevant key will contain an empty dict/list.
    """
    data = {}

    for fetch_fn, key, default in [
        (lambda: get_quote(symbol),                "quote",            {}),
        (lambda: get_overview(symbol),             "overview",         {}),
        (lambda: get_news(symbol),                 "news",             []),
        (lambda: get_technical_indicators(symbol), "technicals",       {}),
        (lambda: get_daily_prices(symbol),         "daily_prices_raw", {}),
    ]:
        try:
            data[key] = fetch_fn()
        except RuntimeError as e:
            app.logger.warning(f"Data fetch warning for {key}: {e}")
            data[key] = default
        except Exception as e:
            app.logger.error(f"Data fetch error for {key}: {e}")
            data[key] = default

    # Unpack daily_prices dict into flat keys that agents expect
    daily_raw = data.pop("daily_prices_raw", {})
    if isinstance(daily_raw, dict):
        data["daily_prices"]      = daily_raw.get("prices", [])
        data["sma_50"]            = daily_raw.get("sma_50")
        data["sma_200"]           = daily_raw.get("sma_200")
        data["current_vs_sma50"]  = daily_raw.get("current_vs_sma50", "N/A")
        data["current_vs_sma200"] = daily_raw.get("current_vs_sma200", "N/A")
    else:
        data["daily_prices"]      = daily_raw if isinstance(daily_raw, list) else []
        data["sma_50"]            = None
        data["sma_200"]           = None
        data["current_vs_sma50"]  = "N/A"
        data["current_vs_sma200"] = "N/A"

    data["news_source"] = "finnhub"
    return data


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/api/health")
def health():
    """Liveness probe — returns 200 with a simple status payload."""
    return jsonify({"status": "ok", "timestamp": int(time.time())})


@app.route("/api/analyze/<symbol>")
def analyze(symbol: str):
    """
    Stream analysis results for the given stock symbol via SSE.

    Runs 8 agents sequentially. After each agent completes, an SSE event
    is sent to the client with the agent's report. A final 'done' event
    is sent once all agents have finished.

    The agent pipeline:
      1. market_agent      — price action & market positioning
      2. news_agent        — news headlines & key events
      3. sentiment_agent   — overall news sentiment score
      4. technical_agent   — RSI, MACD, support/resistance
      5. fundamental_agent — P/E, EPS, valuation
      6. bull_agent        — bull case (uses prior reports)
      7. bear_agent        — bear case (uses prior reports)
      8. verdict_agent     — final BUY/HOLD/SELL decision

    Args:
        symbol: Stock ticker from the URL path (e.g. /api/analyze/AAPL).

    Returns:
        SSE response stream (text/event-stream).
    """
    symbol = symbol.upper().strip()

    def generate():
        # Clean up expired cache entries at the start of each request
        try:
            cache_module.clear_expired()
        except Exception:
            pass

        # --- Phase 1: Fetch all market data (Finnhub) ---
        yield _sse_event({
            "type": "status",
            "message": f"Fetching market data for {symbol}...",
        })

        try:
            all_data = _fetch_all_data(symbol)
        except Exception as e:
            yield _sse_event({
                "type": "error",
                "message": f"Failed to fetch data for {symbol}: {str(e)}",
            })
            return

        # Verify the ticker is valid by checking if we got a price
        quote = all_data.get("quote", {})
        if not quote or quote.get("price") in (None, "N/A", ""):
            yield _sse_event({
                "type": "error",
                "message": (
                    f"Could not find data for ticker '{symbol}'. "
                    f"Please check the symbol and try again."
                ),
            })
            return

        # Send quote + overview + daily prices so the frontend can render
        # the price bar and timeseries chart immediately.
        yield _sse_event({
            "type": "quote",
            "symbol": symbol,
            "data": quote,
            "overview": all_data.get("overview", {}),
            "daily_prices": list(reversed(all_data.get("daily_prices", []))),  # oldest-first for chart
        })

        # --- Phase 2: Run each agent sequentially ---
        # Agents that only need raw market data
        base_agents = [
            market_agent,
            news_agent,
            sentiment_agent,
            technical_agent,
            fundamental_agent,
        ]

        # Cumulative reports dict — passed to bull/bear/verdict agents
        completed_reports = {}

        for agent_module in base_agents:
            agent_name = agent_module.AGENT_NAME
            agent_label = agent_module.AGENT_LABEL

            # Notify frontend that this agent is starting
            yield _sse_event({
                "type": "agent_start",
                "agent": agent_name,
                "label": agent_label,
            })

            try:
                result = agent_module.run(symbol, all_data)
            except Exception as e:
                result = {
                    "agent": agent_name,
                    "label": agent_label,
                    "status": "error",
                    "report": f"{agent_label} encountered an unexpected error: {str(e)}",
                }

            completed_reports[agent_name] = result

            yield _sse_event({
                "type": "agent_complete",
                "agent": agent_name,
                "label": agent_label,
                "status": result.get("status", "error"),
                "report": result.get("report", ""),
            })

            # Brief pause between agents so consecutive calls hit the
            # provider's rate limit window at different times.
            time.sleep(2)

        # --- Phase 3: Bull and Bear agents (receive prior reports) ---
        debate_agents = [bull_agent, bear_agent]

        for agent_module in debate_agents:
            agent_name = agent_module.AGENT_NAME
            agent_label = agent_module.AGENT_LABEL

            yield _sse_event({
                "type": "agent_start",
                "agent": agent_name,
                "label": agent_label,
            })

            debate_data = {**all_data, "reports": completed_reports}

            try:
                result = agent_module.run(symbol, debate_data)
            except Exception as e:
                result = {
                    "agent": agent_name,
                    "label": agent_label,
                    "status": "error",
                    "report": f"{agent_label} encountered an unexpected error: {str(e)}",
                }

            completed_reports[agent_name] = result

            yield _sse_event({
                "type": "agent_complete",
                "agent": agent_name,
                "label": agent_label,
                "status": result.get("status", "error"),
                "report": result.get("report", ""),
            })

            time.sleep(2)

        # --- Phase 4: Final Verdict ---
        yield _sse_event({
            "type": "agent_start",
            "agent": verdict_agent.AGENT_NAME,
            "label": verdict_agent.AGENT_LABEL,
        })

        verdict_data = {**all_data, "reports": completed_reports}

        try:
            verdict_result = verdict_agent.run(symbol, verdict_data)
        except Exception as e:
            verdict_result = {
                "agent": verdict_agent.AGENT_NAME,
                "label": verdict_agent.AGENT_LABEL,
                "status": "error",
                "report": f"Verdict unavailable: {str(e)}",
                "decision": "HOLD",
                "confidence": 0,
            }

        yield _sse_event({
            "type": "verdict",
            "agent": verdict_result.get("agent"),
            "label": verdict_result.get("label"),
            "status": verdict_result.get("status"),
            "report": verdict_result.get("report", ""),
            "decision": verdict_result.get("decision", "HOLD"),
            "confidence": verdict_result.get("confidence", 0),
        })

        # --- Phase 5: Signal completion ---
        yield _sse_event({"type": "done", "symbol": symbol})

    return Response(
        generate(),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",  # Disable Nginx buffering for SSE
        },
    )


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    port = int(os.getenv("PORT", 5001))
    debug = os.getenv("FLASK_ENV", "production") != "production"
    app.logger.info(f"Starting FinSight AI backend on port {port}")
    app.run(host="0.0.0.0", port=port, debug=debug, threaded=True)
