"""
finnhub.py — Market data layer using Finnhub + yfinance.

  Finnhub (free tier, 60 req/min):
    - /quote               → real-time price, change, OHLC
    - /stock/profile2      → company name, sector, exchange
    - /stock/metric        → PE, EPS, beta, 52-week range, etc.
    - /company-news        → recent headlines (free, no sentiment scores)

  yfinance (free, no key):
    - history(period="1y") → daily OHLCV for SMA, RSI, MACD calculation

All functions return the same dict shape as the old alpha_vantage.py
so no agent code needs to change.
"""

import datetime
import logging
import os
import sys

import requests

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import cache

logger = logging.getLogger(__name__)

FINNHUB_BASE = "https://finnhub.io/api/v1"


# ── Helpers ───────────────────────────────────────────────────────────────────

def _api_key() -> str:
    key = os.getenv("FINHUB_API_KEY")
    if not key:
        raise EnvironmentError("FINHUB_API_KEY is not set in the environment.")
    return key


def _clean(value, fallback: str = "Data unavailable") -> str:
    if value is None:
        return fallback
    cleaned = str(value).strip()
    if cleaned in ("", "None", "-", "0", "N/A", "nan", "0.0"):
        return fallback
    return cleaned


def _fh_get(endpoint: str, params: dict):
    """GET a Finnhub endpoint; inject API token; return parsed JSON."""
    params["token"] = _api_key()
    resp = requests.get(f"{FINNHUB_BASE}{endpoint}", params=params, timeout=15)
    resp.raise_for_status()
    return resp.json()


def _ts_to_date(ts: int) -> str:
    return datetime.datetime.utcfromtimestamp(ts).strftime("%Y-%m-%d")


# ── EMA / RSI / MACD helpers ──────────────────────────────────────────────────

def _ema(values: list, period: int) -> list:
    """Compute EMA for a list of values (chronological order, oldest first)."""
    if len(values) < period:
        return []
    k = 2 / (period + 1)
    emas = [sum(values[:period]) / period]  # seed with SMA
    for v in values[period:]:
        emas.append(v * k + emas[-1] * (1 - k))
    return emas


def _compute_rsi(closes: list, period: int = 14) -> float | None:
    """
    Compute RSI from a list of closing prices (oldest first).
    Returns the most-recent RSI value.
    """
    if len(closes) < period + 1:
        return None
    gains, losses = [], []
    for i in range(1, len(closes)):
        delta = closes[i] - closes[i - 1]
        gains.append(max(delta, 0))
        losses.append(max(-delta, 0))
    # Seed with simple averages
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return round(100 - (100 / (1 + rs)), 2)


def _compute_macd(closes: list) -> dict:
    """
    Compute MACD(12,26,9) from closing prices (oldest first).
    Returns dict with macd, signal, histogram (all rounded to 4dp).
    """
    ema12 = _ema(closes, 12)
    ema26 = _ema(closes, 26)
    if not ema12 or not ema26:
        return {}

    # Align: ema26 is shorter, align with end of ema12
    offset = len(ema12) - len(ema26)
    macd_line = [ema12[offset + i] - ema26[i] for i in range(len(ema26))]

    signal_line = _ema(macd_line, 9)
    if not signal_line:
        return {}

    offset2 = len(macd_line) - len(signal_line)
    hist = macd_line[offset2 + len(signal_line) - 1] - signal_line[-1]

    return {
        "macd":   round(macd_line[-1], 4),
        "signal": round(signal_line[-1], 4),
        "hist":   round(hist, 4),
    }


# ── Quote ─────────────────────────────────────────────────────────────────────

def get_quote(symbol: str) -> dict:
    """
    Real-time quote from Finnhub /quote.
    Volume is fetched from yfinance latest trading day (Finnhub /quote omits it).
    """
    sym = symbol.upper()
    cache_key = f"fh_quote:{sym}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    data = _fh_get("/quote", {"symbol": sym})
    if not data or data.get("c", 0) == 0:
        raise RuntimeError(f"No quote data for {sym}. Check the ticker symbol.")

    dp = data.get("dp") or 0
    change_pct = f"{dp:+.2f}%"

    # Volume from yfinance (last trading day)
    volume = "Data unavailable"
    try:
        import yfinance as yf
        hist = yf.Ticker(sym).history(period="2d")
        if not hist.empty and "Volume" in hist.columns:
            volume = str(int(hist["Volume"].iloc[-1]))
    except Exception as e:
        logger.warning(f"yfinance volume fetch failed for {sym}: {e}")

    result = {
        "price":             str(round(data["c"], 4)),
        "change":            str(round(data.get("d", 0), 4)),
        "change_percent":    change_pct,
        "volume":            volume,
        "previous_close":    str(data.get("pc", "")),
        "open":              str(data.get("o", "")),
        "high":              str(data.get("h", "")),
        "low":               str(data.get("l", "")),
        "latest_trading_day": _ts_to_date(data["t"]) if data.get("t") else "",
    }

    cache.set(cache_key, result)
    return result


# ── Company Overview ──────────────────────────────────────────────────────────

def get_overview(symbol: str) -> dict:
    """
    Combine Finnhub /stock/profile2 and /stock/metric to match
    the old alpha_vantage.get_overview() return shape.
    """
    sym = symbol.upper()
    cache_key = f"fh_overview:{sym}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    profile, metrics = {}, {}

    try:
        profile = _fh_get("/stock/profile2", {"symbol": sym})
        logger.info(f"Finnhub profile for {sym}: {profile.get('name')}")
    except Exception as e:
        logger.warning(f"profile2 failed for {sym}: {e}")

    try:
        m_resp  = _fh_get("/stock/metric", {"symbol": sym, "metric": "all"})
        metrics = m_resp.get("metric", {})
    except Exception as e:
        logger.warning(f"metric failed for {sym}: {e}")

    # Market cap: Finnhub returns millions
    market_cap = "Data unavailable"
    try:
        mc = profile.get("marketCapitalization") or metrics.get("marketCapitalization")
        if mc:
            market_cap = str(int(float(mc) * 1_000_000))
    except Exception:
        pass

    # Revenue TTM: revenuePerShareTTM × shareOutstanding(millions)
    revenue_ttm = "Data unavailable"
    try:
        rev_ps = metrics.get("revenuePerShareTTM")
        shares = profile.get("shareOutstanding")
        if rev_ps and shares:
            revenue_ttm = str(int(float(rev_ps) * float(shares) * 1_000_000))
    except Exception:
        pass

    result = {
        "name":                 _clean(profile.get("name")),
        "sector":               _clean(profile.get("finnhubIndustry")),
        "industry":             _clean(profile.get("finnhubIndustry")),
        "exchange":             _clean(profile.get("exchange")),
        "description":          "Data unavailable",
        "market_cap":           market_cap,
        "pe_ratio":             _clean(metrics.get("peTTM")),
        "eps":                  _clean(metrics.get("epsNormalizedAnnual")),
        "revenue_ttm":          revenue_ttm,
        "profit_margin":        _clean(metrics.get("netProfitMarginTTM")),
        "beta":                 _clean(metrics.get("beta")),
        "52_week_high":         _clean(metrics.get("52WeekHigh")),
        "52_week_low":          _clean(metrics.get("52WeekLow")),
        "50_day_ma":            "Data unavailable",
        "200_day_ma":           "Data unavailable",
        "dividend_yield":       _clean(metrics.get("dividendYieldIndicatedAnnual")),
        "analyst_target_price": "Data unavailable",
        "forward_pe":           _clean(metrics.get("peExclExtraTTM")),
        "price_to_book":        _clean(metrics.get("pbAnnual")),
        "ev_to_ebitda":         _clean(metrics.get("evEbitdaAnnual")),
    }

    print(f"[DEBUG] Overview for {sym}: name={result['name']} "
          f"pe={result['pe_ratio']} eps={result['eps']} mktcap={result['market_cap']}")

    cache.set(cache_key, result)
    return result


# ── News ──────────────────────────────────────────────────────────────────────

def get_news(symbol: str) -> list:
    """
    Last 7 days of company news from Finnhub /company-news (free endpoint).
    Sentiment fields default to Neutral/0 — agents handle missing sentiment gracefully.
    """
    sym = symbol.upper()
    cache_key = f"fh_news:{sym}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    date_to   = datetime.datetime.utcnow().strftime("%Y-%m-%d")
    date_from = (datetime.datetime.utcnow() - datetime.timedelta(days=7)).strftime("%Y-%m-%d")

    raw = _fh_get("/company-news", {"symbol": sym, "from": date_from, "to": date_to})

    if not isinstance(raw, list):
        logger.warning(f"Unexpected news response for {sym}: {type(raw)}")
        return []

    articles = []
    for item in raw[:10]:
        articles.append({
            "title":                   item.get("headline", "N/A"),
            "summary":                 (item.get("summary") or "")[:500],
            "source":                  item.get("source", "N/A"),
            "url":                     item.get("url", ""),
            "published_at":            _ts_to_date(item["datetime"]) if item.get("datetime") else "N/A",
            "overall_sentiment":       "Neutral",
            "overall_sentiment_score": 0,
            "ticker_sentiment":        "Neutral",
            "ticker_sentiment_score":  0,
        })

    cache.set(cache_key, articles)
    return articles


# ── Technical Indicators (yfinance + manual computation) ─────────────────────

def get_technical_indicators(symbol: str) -> dict:
    """
    Compute RSI-14 and MACD(12,26,9) from yfinance daily closes.
    Returns same shape as old alpha_vantage.get_technical_indicators().
    """
    sym = symbol.upper()
    cache_key = f"fh_technicals:{sym}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    result = {}

    try:
        import yfinance as yf
        hist = yf.Ticker(sym).history(period="1y")
        if hist.empty:
            raise RuntimeError("yfinance returned empty history")

        closes = hist["Close"].tolist()           # chronological (oldest first)
        latest_date = hist.index[-1].strftime("%Y-%m-%d")

        # RSI
        rsi_val = _compute_rsi(closes, period=14)
        if rsi_val is not None:
            result["rsi"]      = str(rsi_val)
            result["rsi_date"] = latest_date
        else:
            result["rsi"] = "Data unavailable"

        # MACD
        macd_vals = _compute_macd(closes)
        if macd_vals:
            result["macd"]        = str(macd_vals["macd"])
            result["macd_signal"] = str(macd_vals["signal"])
            result["macd_hist"]   = str(macd_vals["hist"])
            result["macd_date"]   = latest_date
        else:
            result["macd"] = "Data unavailable"

        print(f"[DEBUG] Technicals for {sym}: RSI={result.get('rsi')} "
              f"MACD={result.get('macd')} Signal={result.get('macd_signal')}")

    except Exception as e:
        logger.warning(f"Technical indicator computation failed for {sym}: {e}")
        result["rsi"]  = "Data unavailable"
        result["macd"] = "Data unavailable"

    cache.set(cache_key, result)
    return result


# ── Daily Prices (yfinance) ───────────────────────────────────────────────────

def get_daily_prices(symbol: str) -> dict:
    """
    Fetch up to 200 trading days of OHLCV via yfinance and compute SMA-50/200.
    Returns same shape as old alpha_vantage.get_daily_prices().
    Data is returned newest-first to match agent expectations.
    """
    sym = symbol.upper()
    cache_key = f"fh_daily:{sym}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    empty = {"prices": [], "sma_50": None, "sma_200": None,
             "current_vs_sma50": "N/A", "current_vs_sma200": "N/A"}

    try:
        import yfinance as yf
        hist = yf.Ticker(sym).history(period="1y")   # ~252 trading days
        if hist.empty:
            return empty

        # Build prices list newest-first
        prices = []
        closes = []
        for date, row in reversed(list(hist.iterrows())):
            date_str = date.strftime("%Y-%m-%d")
            close_val = float(row["Close"])
            prices.append({
                "date":   date_str,
                "open":   str(round(float(row["Open"]), 4)),
                "high":   str(round(float(row["High"]), 4)),
                "low":    str(round(float(row["Low"]), 4)),
                "close":  str(round(close_val, 4)),
                "volume": str(int(row["Volume"])),
            })
            closes.append(close_val)

        prices = prices[:200]
        closes = closes[:200]

        sma_50  = round(sum(closes[:50])  / 50,  2) if len(closes) >= 50  else None
        sma_200 = round(sum(closes[:200]) / 200, 2) if len(closes) >= 200 else None
        current = closes[0] if closes else None

        def vs_sma(price, sma):
            if price is None or sma is None:
                return "N/A"
            return "above" if price > sma else "below"

        result = {
            "prices":            prices,
            "sma_50":            sma_50,
            "sma_200":           sma_200,
            "current_vs_sma50":  vs_sma(current, sma_50),
            "current_vs_sma200": vs_sma(current, sma_200),
        }

        print(f"[DEBUG] Daily prices for {sym}: {len(prices)} days, "
              f"SMA50={sma_50}, SMA200={sma_200}, "
              f"vs50={result['current_vs_sma50']}, vs200={result['current_vs_sma200']}")

        cache.set(cache_key, result)
        return result

    except Exception as e:
        logger.error(f"Daily price fetch failed for {sym}: {e}")
        return empty
