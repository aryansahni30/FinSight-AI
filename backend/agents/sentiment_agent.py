"""
sentiment_agent.py — Market Sentiment Analyst agent.

Scores overall market sentiment across recent headlines using the
sentiment labels and scores provided by Alpha Vantage, then asks
Claude to synthesize a final BULLISH / BEARISH / NEUTRAL reading
with a confidence percentage.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "sentiment_agent"
AGENT_LABEL = "Sentiment Analyst"


def run(symbol: str, data: dict) -> dict:
    """
    Produce an overall sentiment reading from recent news sentiment scores.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched data; uses key 'news'.

    Returns:
        Dict with keys: agent, label, status, report.
    """
    news_items = data.get("news", [])
    quote = data.get("quote", {})

    # Aggregate ticker-specific sentiment scores
    scores = []
    sentiment_lines = []
    for article in news_items:
        score = article.get("ticker_sentiment_score", 0)
        label = article.get("ticker_sentiment", article.get("overall_sentiment", "Neutral"))
        title = article.get("title", "N/A")
        try:
            scores.append(float(score))
        except (ValueError, TypeError):
            pass
        sentiment_lines.append(f"- [{label}] {title}")

    avg_score = sum(scores) / len(scores) if scores else 0

    # If no news scores, use today's price change as a proxy sentiment signal
    if not scores:
        try:
            change_pct = float(quote.get("change_percent", "0%").replace("%", ""))
            avg_score = change_pct / 100  # Normalize to -1..+1 range roughly
        except (ValueError, TypeError):
            avg_score = 0

    overall_label = (
        "BULLISH" if avg_score > 0.15
        else "BEARISH" if avg_score < -0.15
        else "NEUTRAL"
    )

    sentiment_summary = "\n".join(sentiment_lines) if sentiment_lines else "No individual article sentiments available."
    sentiment_context = (
        f"Stock: {symbol.upper()}\n"
        f"Today's Price Change: {quote.get('change_percent', 'N/A')}\n"
        f"Average News Sentiment Score: {avg_score:.4f} (range: -1 bearish to +1 bullish)\n"
        f"Preliminary Overall Reading: {overall_label}\n\n"
        f"Individual Article Sentiments:\n{sentiment_summary}"
    )

    system_prompt = (
        f"You are a Market Sentiment Analyst. Based on the data provided for {symbol.upper()}, "
        f"give an overall sentiment reading: BULLISH, BEARISH, or NEUTRAL with a confidence percentage. "
        f"If individual news headlines are unavailable, use the price action, trend, and your knowledge "
        f"of the company's market position to assess sentiment. "
        f"Explain what's driving sentiment in 2-3 paragraphs. "
        f"Be direct — start with the overall reading and confidence, then explain the reasoning."
    )

    try:
        report = llm.chat(system_prompt, f"Analyze the sentiment data:\n\n{sentiment_context}", max_tokens=400)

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
            "report": f"Sentiment analysis unavailable: {str(e)}",
        }
