"""
bear_agent.py — Bear Researcher agent.

Reads all prior analyst reports and constructs the strongest possible
case AGAINST buying the stock. Highlights risks, red flags, and why
the bull thesis is flawed. Claude argues the bearish thesis.
"""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import llm

AGENT_NAME = "bear_agent"
AGENT_LABEL = "Bear Researcher"


def run(symbol: str, data: dict) -> dict:
    """
    Build the bear case against the given stock using all prior agent reports.

    Args:
        symbol: The stock ticker being analyzed.
        data: Dict containing pre-fetched Alpha Vantage data AND
              a 'reports' key with completed agent outputs so far.

    Returns:
        Dict with keys: agent, label, status, report.
    """
    prior_reports = data.get("reports", {})

    # Compile all prior agent findings into a single brief
    combined_analysis = ""
    for agent_name, report_data in prior_reports.items():
        if isinstance(report_data, dict) and report_data.get("report"):
            label = report_data.get("label", agent_name)
            combined_analysis += f"=== {label} ===\n{report_data['report']}\n\n"

    if not combined_analysis:
        combined_analysis = "Limited data available — construct the bear case from general knowledge about the company and sector risks."

    overview = data.get("overview", {})
    company_name = overview.get("name", symbol.upper())

    system_prompt = (
        f"You are a skeptical Bear Researcher. Using ALL the analysis reports provided, "
        f"construct the strongest possible case AGAINST buying {symbol.upper()} ({company_name}). "
        f"Highlight risks, red flags, competitive threats, and why the bulls are wrong. "
        f"Be direct and critical. Use 3-5 bullet points or numbered arguments. "
        f"Do NOT hedge — argue the bear case as convincingly as possible."
    )

    try:
        report = llm.chat(
            system_prompt,
            f"Here are all the analyst reports for {symbol.upper()}. Build the strongest bear case:\n\n{combined_analysis}",
            max_tokens=600,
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
            "report": f"Bear research unavailable: {str(e)}",
        }
