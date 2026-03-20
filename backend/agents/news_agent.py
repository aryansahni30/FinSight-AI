"""
news_agent.py — Financial News Analyst agent.

Fetches the latest news headlines and summaries for a stock symbol,
then uses Claude to identify the 3 most impactful stories and assess
overall news flow direction.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "news_agent"
AGENT_LABEL = "News Analyst"


def run(symbol: str, data: dict) -> dict:
    """
    Summarize and analyze recent news for the given stock symbol.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched data; uses key 'news'
              (list of article dicts from Alpha Vantage NEWS_SENTIMENT).

    Returns:
        Dict with keys: agent, label, status, report.
    """
    news_items = data.get("news", [])
    news_source = data.get("news_source", "unknown")

    # Format headlines and summaries for Claude
    news_text = ""
    for i, article in enumerate(news_items[:10], start=1):
        news_text += (
            f"{i}. [{article.get('published_at', 'N/A')}] "
            f"{article.get('title', 'N/A')}\n"
            f"   Source: {article.get('source', 'N/A')} | "
            f"Sentiment: {article.get('ticker_sentiment', article.get('overall_sentiment', 'Neutral'))}\n"
            f"   Summary: {article.get('summary', 'N/A')[:300]}\n\n"
        )

    if not news_text:
        news_text = (
            f"No real-time news headlines are currently available for {symbol.upper()}. "
            f"Please provide a general assessment of typical news drivers and catalysts "
            f"for this company based on your knowledge."
        )

    source_note = " (via Yahoo Finance RSS)" if news_source == "yahoo_rss" else ""
    system_prompt = (
        f"You are a Financial News Analyst. Review these recent news headlines and summaries "
        f"for {symbol.upper()}{source_note}. Identify the 3 most impactful stories, explain why they matter, "
        f"and assess overall news flow direction. If no specific headlines are provided, "
        f"discuss the typical news catalysts and risks for this company based on your knowledge. "
        f"Be specific and concise — 3-4 short paragraphs."
    )

    try:
        report = llm.chat(
            system_prompt,
            f"Here are the latest news articles for {symbol.upper()}:\n\n{news_text}\nPlease analyze these news items.",
            max_tokens=500,
        )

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
            "report": f"News analysis unavailable: {str(e)}",
        }
