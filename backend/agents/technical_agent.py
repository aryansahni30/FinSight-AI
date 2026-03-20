"""
technical_agent.py — Technical Analysis Expert agent.

Analyzes RSI, MACD, and recent price trend data for a stock symbol.
Identifies trend direction, momentum signals, overbought/oversold
conditions, and key support/resistance levels via Claude.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "technical_agent"
AGENT_LABEL = "Technical Analyst"


def _calculate_support_resistance(daily_prices: list) -> dict:
    """
    Estimate simple support and resistance levels from the last 30 days of prices.

    Args:
        daily_prices: List of price dicts with 'high', 'low', 'close' keys.

    Returns:
        Dict with 'support' and 'resistance' float values.
    """
    try:
        highs = [float(d["high"]) for d in daily_prices if d.get("high") != "N/A"]
        lows = [float(d["low"]) for d in daily_prices if d.get("low") != "N/A"]
        if highs and lows:
            return {
                "resistance": round(max(highs), 2),
                "support": round(min(lows), 2),
            }
    except (ValueError, TypeError):
        pass
    return {"resistance": "N/A", "support": "N/A"}


def run(symbol: str, data: dict) -> dict:
    """
    Perform technical analysis using RSI, MACD, and price trend data.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched data; uses 'technicals',
              'daily_prices', and 'quote'.

    Returns:
        Dict with keys: agent, label, status, report.
    """
    technicals = data.get("technicals", {})
    daily = data.get("daily_prices", [])
    quote = data.get("quote", {})

    sr = _calculate_support_resistance(daily)

    # Short-term trend from most recent 10 days (index 0 = newest)
    trend_direction = "sideways"
    if len(daily) >= 10:
        try:
            closes = [float(d["close"]) for d in daily[:10]
                      if d.get("close") not in ("N/A", "Data unavailable")]
            if len(closes) >= 2:
                if closes[0] > closes[-1] * 1.02:
                    trend_direction = "uptrend"
                elif closes[0] < closes[-1] * 0.98:
                    trend_direction = "downtrend"
        except (ValueError, TypeError):
            pass

    # Calculated SMAs from daily price data
    sma_50  = data.get("sma_50",  "Data unavailable")
    sma_200 = data.get("sma_200", "Data unavailable")
    vs_50   = data.get("current_vs_sma50",  "N/A")
    vs_200  = data.get("current_vs_sma200", "N/A")

    technical_context = f"""
Stock: {symbol.upper()}
Current Price: ${quote.get('price', 'N/A')}

Momentum Indicators:
- RSI (14-day): {technicals.get('rsi', 'Data unavailable')} (as of {technicals.get('rsi_date', 'N/A')})
- MACD Line: {technicals.get('macd', 'Data unavailable')}
- MACD Signal: {technicals.get('macd_signal', 'Data unavailable')}
- MACD Histogram: {technicals.get('macd_hist', 'Data unavailable')} (as of {technicals.get('macd_date', 'N/A')})

Moving Averages:
- 50-Day SMA: {sma_50} (price is {vs_50})
- 200-Day SMA: {sma_200} (price is {vs_200})

Price Trend (last 10 trading days): {trend_direction}
30-Day Support: ${sr['support']} | 30-Day Resistance: ${sr['resistance']}
    """.strip()

    system_prompt = (
        f"You are a Technical Analysis Expert. Analyze the RSI, MACD, and price trend data "
        f"for {symbol.upper()}. Identify: trend direction, momentum signals, overbought/oversold "
        f"conditions, and key support/resistance levels. "
        f"RSI > 70 = overbought, RSI < 30 = oversold. MACD above signal = bullish, below = bearish. "
        f"If a specific indicator shows 'Data unavailable', note it briefly in one sentence "
        f"and focus your analysis on the indicators that ARE present. "
        f"Keep to 3-4 concise paragraphs with clear, confident takeaways."
    )

    try:
        report = llm.chat(system_prompt, f"Perform technical analysis on:\n\n{technical_context}", max_tokens=500)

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
            "report": f"Technical analysis unavailable: {str(e)}",
        }
