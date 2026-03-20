"""
fundamental_agent.py — Fundamentals Analyst agent.

Evaluates the financial health of a stock using P/E ratio, EPS,
market cap, revenue, and other fundamental metrics from Alpha Vantage.
Claude compares the metrics to industry norms and assesses valuation.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "fundamental_agent"
AGENT_LABEL = "Fundamentals Analyst"


def _format_large_number(value: str) -> str:
    """
    Format a large number string into a human-readable form (e.g. $2.5T, $800B).

    Args:
        value: Numeric string (could be 'N/A').

    Returns:
        Formatted string or the original value if not parseable.
    """
    try:
        num = float(value)
        if abs(num) >= 1_000_000_000_000:
            return f"${num / 1_000_000_000_000:.2f}T"
        elif abs(num) >= 1_000_000_000:
            return f"${num / 1_000_000_000:.2f}B"
        elif abs(num) >= 1_000_000:
            return f"${num / 1_000_000:.2f}M"
        return f"${num:,.2f}"
    except (ValueError, TypeError):
        return value


def run(symbol: str, data: dict) -> dict:
    """
    Analyze the fundamental financial health of the given stock symbol.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched data; uses 'overview' and 'quote'.

    Returns:
        Dict with keys: agent, label, status, report.
    """
    overview = data.get("overview", {})
    quote = data.get("quote", {})

    fundamental_context = f"""
Stock: {symbol.upper()} — {overview.get('name', 'N/A')}
Sector: {overview.get('sector', 'N/A')} | Industry: {overview.get('industry', 'N/A')}
Current Price: ${quote.get('price', 'N/A')}

Valuation Metrics:
- P/E Ratio (TTM): {overview.get('pe_ratio', 'N/A')}
- Forward P/E: {overview.get('forward_pe', 'N/A')}
- Price/Book Ratio: {overview.get('price_to_book', 'N/A')}
- EV/EBITDA: {overview.get('ev_to_ebitda', 'N/A')}
- Analyst Target Price: ${overview.get('analyst_target_price', 'N/A')}

Financial Health:
- EPS (TTM): ${overview.get('eps', 'N/A')}
- Revenue (TTM): {_format_large_number(overview.get('revenue_ttm', 'N/A'))}
- Profit Margin: {overview.get('profit_margin', 'N/A')}
- Market Cap: {_format_large_number(overview.get('market_cap', 'N/A'))}

Growth & Risk:
- Beta: {overview.get('beta', 'N/A')}
- Dividend Yield: {overview.get('dividend_yield', 'N/A')}
- 52-Week High: ${overview.get('52_week_high', 'N/A')}
- 52-Week Low: ${overview.get('52_week_low', 'N/A')}

Company Description:
{overview.get('description', 'N/A')[:400]}
    """.strip()

    system_prompt = (
        f"You are a Fundamentals Analyst. Evaluate the financial health of {symbol.upper()} "
        f"using the P/E ratio, EPS, market cap, and revenue data provided. "
        f"Compare key metrics to industry norms and assess whether the stock is fairly valued, "
        f"undervalued, or overvalued. Discuss profitability and growth trajectory. "
        f"If a metric is labeled 'Data unavailable', skip it in one sentence and focus on "
        f"the metrics that are present — do not repeat the limitation. "
        f"Keep to 3-4 concise, confident paragraphs."
    )

    try:
        report = llm.chat(system_prompt, f"Analyze these fundamental metrics:\n\n{fundamental_context}", max_tokens=500)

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
            "report": f"Fundamental analysis unavailable: {str(e)}",
        }
