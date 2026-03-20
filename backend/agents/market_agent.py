"""
market_agent.py — Market Data Analyst agent.

Analyzes current price action, volume trends, and market positioning
using data fetched from Alpha Vantage (quote + daily prices + overview).
Produces a concise, data-driven market summary via Claude.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "market_agent"
AGENT_LABEL = "Market Analyst"


def run(symbol: str, data: dict) -> dict:
    """
    Analyze current price action and market positioning for the given symbol.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched Alpha Vantage data with keys:
              quote, overview, daily_prices, technicals, news.

    Returns:
        Dict with keys: agent, label, status, report.
        On failure, status is "error" and report contains the error message.
    """
    quote = data.get("quote", {})
    overview = data.get("overview", {})
    daily = data.get("daily_prices", [])

    # Use calculated SMAs from daily prices when available; fall back to overview
    sma_50  = data.get("sma_50")  or overview.get("50_day_ma",  "Data unavailable")
    sma_200 = data.get("sma_200") or overview.get("200_day_ma", "Data unavailable")
    vs_50   = data.get("current_vs_sma50",  "N/A")
    vs_200  = data.get("current_vs_sma200", "N/A")

    # 5-day price change from the prices list (index 0 = most recent)
    trend_summary = ""
    if daily and len(daily) >= 5:
        try:
            closes = [float(d["close"]) for d in daily[:5] if d.get("close") not in ("N/A", "Data unavailable")]
            if len(closes) >= 2:
                pct = ((closes[0] - closes[-1]) / closes[-1]) * 100
                trend_summary = f"5-day price change: {pct:+.2f}%"
        except (ValueError, TypeError):
            pass

    market_context = f"""
Stock Symbol: {symbol.upper()}
Current Price: ${quote.get('price', 'N/A')}
Today's Change: {quote.get('change', 'N/A')} ({quote.get('change_percent', 'N/A')})
Open: ${quote.get('open', 'N/A')} | High: ${quote.get('high', 'N/A')} | Low: ${quote.get('low', 'N/A')}
Volume: {quote.get('volume', 'N/A')}
52-Week High: ${overview.get('52_week_high', 'N/A')} | 52-Week Low: ${overview.get('52_week_low', 'N/A')}
50-Day SMA: {sma_50} (price is {vs_50} SMA-50)
200-Day SMA: {sma_200} (price is {vs_200} SMA-200)
Beta: {overview.get('beta', 'N/A')}
{trend_summary}
    """.strip()

    system_prompt = (
        f"You are a Market Data Analyst. Analyze the current price action, volume trends, "
        f"and market positioning for {symbol.upper()}. Be concise and data-driven. "
        f"Focus on: current price vs moving averages, volume trend, momentum direction. "
        f"If any specific data point is marked 'Data unavailable', acknowledge it in one "
        f"sentence and move on — do not dwell on missing data. "
        f"Keep your analysis to 3-4 short paragraphs with specific numbers."
    )

    try:
        report = llm.chat(system_prompt, f"Analyze the following market data:\n\n{market_context}", max_tokens=500)

        return {
            "agent": AGENT_NAME,
            "label": AGENT_LABEL,
            "status": "completed",
            "report": report,
        }

    except Exception as e:
        return {
            "agent": AGENT_NAME,
            "label": AGENT_LABEL,
            "status": "error",
            "report": f"Market analysis unavailable: {str(e)}",
        }
