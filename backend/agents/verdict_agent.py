"""
verdict_agent.py — Portfolio Manager / Final Verdict agent.

Reads all analyst reports (including bull and bear researchers)
and produces a final decisive BUY / HOLD / SELL recommendation
with a confidence score and supporting reasoning.
"""

import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME  = "verdict_agent"
AGENT_LABEL = "Portfolio Manager"


def _extract_key_signals(reports: dict) -> str:
    """Pull the most decision-relevant data points from prior reports."""
    lines = []
    for key in ["market_agent", "technical_agent", "fundamental_agent",
                "sentiment_agent", "news_agent", "bull_agent", "bear_agent"]:
        r = reports.get(key, {})
        if r.get("report"):
            # Take first 300 chars — enough for the key signal without flooding context
            snippet = r["report"].replace("\n", " ").strip()[:300]
            lines.append(f"[{r.get('label', key)}]: {snippet}")
    return "\n".join(lines)


def run(symbol: str, data: dict) -> dict:
    prior_reports = data.get("reports", {})
    overview      = data.get("overview", {})
    quote         = data.get("quote", {})

    company_name   = overview.get("name", symbol.upper())
    current_price  = quote.get("price", "N/A")
    pe_ratio       = overview.get("pe_ratio", "N/A")
    eps            = overview.get("eps", "N/A")
    beta           = overview.get("beta", "N/A")
    week52_high    = overview.get("52_week_high", "N/A")
    week52_low     = overview.get("52_week_low", "N/A")
    sma50          = data.get("sma_50", "N/A")
    sma200         = data.get("sma_200", "N/A")
    vs50           = data.get("current_vs_sma50", "N/A")
    vs200          = data.get("current_vs_sma200", "N/A")

    key_signals = _extract_key_signals(prior_reports)

    # Also grab full bull and bear reports — these are the most decision-relevant
    bull_report = prior_reports.get("bull_agent",  {}).get("report", "Not available")
    bear_report = prior_reports.get("bear_agent",  {}).get("report", "Not available")

    system_prompt = f"""You are a decisive Portfolio Manager making a final investment call on {symbol.upper()} ({company_name}) at ${current_price}.

You have received reports from 7 specialist agents. Your job is to weigh all the evidence and make a CLEAR, CONFIDENT recommendation — not a hedge.

MARKET CONTEXT:
- Price vs SMA-50: {vs50} | Price vs SMA-200: {vs200}
- SMA-50: {sma50} | SMA-200: {sma200}
- 52-Week Range: ${week52_low} – ${week52_high}
- P/E: {pe_ratio} | EPS: {eps} | Beta: {beta}

DECISION FRAMEWORK — use this to pick BUY, HOLD, or SELL:
- BUY: Weight of evidence clearly favors upside. Strong technicals OR cheap valuation OR strong momentum. Bull case materially stronger than bear case. Confidence 65–95%.
- SELL: Weight of evidence clearly favors downside. Broken technicals, overvaluation, deteriorating fundamentals, or overwhelmingly negative news/sentiment. Bear case materially stronger. Confidence 60–90%.
- HOLD: Genuine balance — roughly equal bull and bear arguments, no clear near-term catalyst either way, fair value. Confidence 40–65%.

DO NOT default to HOLD just because data is mixed. Study the bull vs bear reports carefully. If one side is materially stronger, make that call.

You MUST respond in this EXACT format — nothing before the first line:

DECISION: BUY
CONFIDENCE: 78%

TOP REASONS:
1. [specific data-backed reason]
2. [specific data-backed reason]
3. [specific data-backed reason]

KEY RISK: [the single most important risk that could invalidate this call]

TIME HORIZON: [short-term (days-weeks) / medium-term (1-6 months) / long-term (6+ months)] — [1 sentence why]

SUMMARY: [2-3 sentence synthesis of the overall thesis, referencing specific data points]"""

    user_message = f"""ANALYST SIGNAL SUMMARY for {symbol.upper()}:

{key_signals}

BULL RESEARCHER (full):
{bull_report[:600]}

BEAR RESEARCHER (full):
{bear_report[:600]}

Make your final investment call now."""

    try:
        report = llm.chat(system_prompt, user_message, max_tokens=1000)

        # Debug: always print raw verdict so we can see what the model returned
        print(f"\n[VERDICT RAW for {symbol}]\n{report[:600]}\n{'='*60}")

        decision   = "HOLD"
        confidence = 50

        # Flexible regex: handle markdown bold (**DECISION:**), same-line, etc.
        dec_match = re.search(
            r"(?:\*{0,2})DECISION(?:\*{0,2}):?\s*(?:\*{0,2})\s*(BUY|HOLD|SELL)\b",
            report, re.IGNORECASE
        )
        if dec_match:
            decision = dec_match.group(1).upper()

        conf_match = re.search(r"CONFIDENCE:?\s*\*{0,2}\s*(\d+)", report, re.IGNORECASE)
        if conf_match:
            confidence = min(100, max(0, int(conf_match.group(1))))

        print(f"[VERDICT PARSED] decision={decision} confidence={confidence}")

        return {
            "agent":      AGENT_NAME,
            "label":      AGENT_LABEL,
            "status":     "completed",
            "report":     report,
            "decision":   decision,
            "confidence": confidence,
        }

    except Exception as e:
        return {
            "agent":      AGENT_NAME,
            "label":      AGENT_LABEL,
            "status":     "error",
            "report":     f"Final verdict unavailable: {str(e)}",
            "decision":   "HOLD",
            "confidence": 0,
        }
