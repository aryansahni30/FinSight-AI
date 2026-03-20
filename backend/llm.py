"""
llm.py — NVIDIA NIM client for FinSight AI agents.
Uses Qwen3 235B via NVIDIA's OpenAI-compatible API.
40 requests/minute free, no daily cap.
"""

from openai import OpenAI
import os

_client = None

def _get_client() -> OpenAI:
    global _client
    if _client is None:
        api_key = os.getenv("NVIDIA_API_KEY")
        if not api_key:
            raise EnvironmentError(
                "NVIDIA_API_KEY not set in environment.")
        _client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=api_key
        )
    return _client

def chat(system_prompt: str, user_message: str,
         max_tokens: int = 500) -> str:
    client = _get_client()
    combined = f"{system_prompt}\n\n{user_message}"
    response = client.chat.completions.create(
        model="qwen/qwen3.5-122b-a10b",
        messages=[{"role": "user", "content": combined}],
        max_tokens=max_tokens,
        temperature=0.7,
        extra_body={"thinking": {"type": "disabled"}}
    )
    text = response.choices[0].message.content
    if not text:
        raise RuntimeError("Empty response from NVIDIA NIM.")
    return text

