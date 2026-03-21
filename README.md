# FinSight AI — Multi-Agent Stock Analysis Platform

A full-stack web application that analyzes any stock ticker using **8 specialized AI agents** powered by Claude. Agents run sequentially with live progress updates streamed to the frontend via Server-Sent Events, culminating in a final BUY / HOLD / SELL recommendation.

## Screenshot

![App Demo showing the PR reviewer](images/finsight-1.png)
![App Demo showing the PR reviewer](images/finsight-2.png)

---

## Features

- **8 Specialized Agents**: Market Analyst, News Analyst, Sentiment Analyst, Technical Analyst, Fundamentals Analyst, Bull Researcher, Bear Researcher, Portfolio Manager
- **Live Streaming**: Watch agents work in real-time via SSE — no page refresh needed
- **Bloomberg Terminal UI**: Dark, professional frontend built with React + Tailwind
- **Smart Caching**: SQLite cache preserves the Alpha Vantage free-tier limit (25 calls/day)
- **Graceful Degradation**: Individual agent failures don't crash the full analysis

---

## Architecture

```
finsight-ai/
├── backend/
│   ├── app.py                    ← Flask server, SSE streaming
│   ├── cache.py                  ← SQLite caching (1-hour TTL)
│   ├── data/
│   │   └── alpha_vantage.py      ← Alpha Vantage API wrapper
│   └── agents/
│       ├── market_agent.py       ← Price action & market data
│       ├── news_agent.py         ← News headlines & key events
│       ├── sentiment_agent.py    ← Sentiment scoring
│       ├── technical_agent.py    ← RSI, MACD, support/resistance
│       ├── fundamental_agent.py  ← P/E, EPS, valuation
│       ├── bull_agent.py         ← Bullish thesis
│       ├── bear_agent.py         ← Bearish thesis
│       └── verdict_agent.py      ← Final BUY/HOLD/SELL decision
└── frontend/
    └── index.html                ← Complete React app (CDN, no build step)
```

**Agent Pipeline:**

1. All Alpha Vantage data is fetched upfront (with caching)
2. Agents 1–5 analyze specific data domains independently
3. Bull & Bear agents read all prior reports and debate
4. Verdict agent synthesizes everything into a final decision

---

## Setup & Running Locally

### 1. Get API Keys

- **Anthropic (Claude)**: https://console.anthropic.com/
- **Alpha Vantage**: https://www.alphavantage.co/support/#api-key (free tier: 25 calls/day)

### 2. Configure Environment

Copy your keys into `.env`:

```
ANTHROPIC_API_KEY=your_key_here
ALPHA_VANTAGE_API_KEY=your_key_here
PORT=5001
```

### 3. Install Dependencies

```bash
cd finsight-ai
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 4. Run the Backend

```bash
python backend/app.py
```

You should see: `Starting FinSight AI backend on port 5001`

### 5. Open the Frontend

Open `frontend/index.html` directly in your browser (no server needed — uses CDN React).

---

## Deploying to Render

1. Push this repo to GitHub
2. Create a new **Web Service** on Render pointing to the repo
3. Set **Build Command**: `pip install -r requirements.txt`
4. Set **Start Command**: `python backend/app.py`
5. Add your environment variables in Render's dashboard
6. Deploy the frontend as a separate **Static Site** (just upload `frontend/index.html`), or serve it from Flask

---

## Tech Stack

| Layer     | Technology                          |
|-----------|-------------------------------------|
| Backend   | Python 3.11, Flask, Flask-CORS      |
| Frontend  | React 18 (CDN), Tailwind CSS (CDN)  |
| AI        | Anthropic Claude (claude-haiku)     |
| Data      | Alpha Vantage REST API              |
| Cache     | SQLite (Python built-in)            |
| Streaming | Server-Sent Events (SSE)            |
