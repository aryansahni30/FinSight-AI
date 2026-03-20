"""
alpha_vantage.py — All Alpha Vantage API calls in one place.

Each function checks the SQLite cache before making a network request.
On a cache miss, the result is fetched from Alpha Vantage and stored
for up to 1 hour to stay within the free-tier limit of 25 calls/day.

Rate limiting: free tier allows 5 requests/minute and 25/day.
A 12-second inter-call delay is enforced so sequential fetches never
exceed the per-minute cap.
"""

import logging
import os
import re
import requests
import sys
import time
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import cache

logger = logging.getLogger(__name__)

BASE_URL = "https://www.alphavantage.co/query"

# Enforce ≥12 seconds between API calls to stay under 5/minute free-tier cap
_RATE_LIMIT_SECONDS = 12
_last_api_call_time: float = 0.0


def _api_key() -> str:
    """Return the Alpha Vantage API key from the environment."""
    key = os.getenv("ALPHA_VANTAGE_API_KEY")
    if not key:
        raise EnvironmentError("ALPHA_VANTAGE_API_KEY is not set in the environment.")
    return key


def _clean(value: str, fallback: str = "Data unavailable") -> str:
    """
    Normalize API values that mean 'no data' into a consistent fallback string.

    Alpha Vantage sometimes returns "None", "-", "0", or empty string for
    fields that are not applicable. This normalizes all of those to a clear label.

    Args:
        value:    Raw string value from the API response.
        fallback: String to return when the value is considered empty.

    Returns:
        The original value if meaningful, otherwise fallback.
    """
    if value is None:
        return fallback
    cleaned = str(value).strip()
    if cleaned in ("", "None", "-", "0", "N/A"):
        return fallback
    return cleaned


def _fetch(params: dict) -> dict:
    """
    Make a rate-limited GET request to the Alpha Vantage API.

    Enforces a minimum gap of _RATE_LIMIT_SECONDS between successive calls.
    Raises RuntimeError on API-level errors (bad ticker, rate limit notice, etc.)

    Args:
        params: Query parameters (apikey is appended here).

    Returns:
        Parsed JSON response dict.
    """
    global _last_api_call_time

    # Enforce per-minute rate limit
    elapsed = time.time() - _last_api_call_time
    if elapsed < _RATE_LIMIT_SECONDS:
        sleep_for = _RATE_LIMIT_SECONDS - elapsed
        logger.debug(f"Rate limiting: sleeping {sleep_for:.1f}s before API call")
        time.sleep(sleep_for)

    params["apikey"] = _api_key()
    logger.debug(f"Alpha Vantage request: function={params.get('function')} symbol={params.get('symbol')}")

    response = requests.get(BASE_URL, params=params, timeout=15)
    _last_api_call_time = time.time()
    response.raise_for_status()

    data = response.json()

    # Log first 300 chars of raw response for debugging
    logger.debug(f"Alpha Vantage raw response keys: {list(data.keys())}")

    if "Error Message" in data:
        raise RuntimeError(f"Alpha Vantage error: {data['Error Message']}")

    if "Note" in data:
        logger.warning(f"Alpha Vantage rate limit hit: {data['Note']}")
        raise RuntimeError(f"Alpha Vantage rate limit: {data['Note']}")

    if "Information" in data:
        logger.warning(f"Alpha Vantage info message: {data['Information']}")
        raise RuntimeError(f"Alpha Vantage info: {data['Information']}")

    return data


def get_quote(symbol: str) -> dict:
    """
    Fetch the real-time global quote for a stock symbol.

    Args:
        symbol: The stock ticker symbol (e.g. "AAPL").

    Returns:
        Dict with keys: price, change, change_percent, volume, open, high, low.
    """
    cache_key = f"quote:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    data = _fetch({"function": "GLOBAL_QUOTE", "symbol": symbol.upper()})
    quote = data.get("Global Quote", {})

    result = {
        "price":           _clean(quote.get("05. price")),
        "change":          _clean(quote.get("09. change")),
        "change_percent":  _clean(quote.get("10. change percent")),
        "volume":          _clean(quote.get("06. volume")),
        "previous_close":  _clean(quote.get("08. previous close")),
        "open":            _clean(quote.get("02. open")),
        "high":            _clean(quote.get("03. high")),
        "low":             _clean(quote.get("04. low")),
        "latest_trading_day": _clean(quote.get("07. latest trading day")),
    }

    cache.set(cache_key, result)
    return result


def get_overview(symbol: str) -> dict:
    """
    Fetch company overview and fundamental data for a stock symbol.

    Includes P/E ratio, EPS, market cap, 52-week high/low, sector, etc.

    Args:
        symbol: The stock ticker symbol.

    Returns:
        Dict with fundamental company metrics. Any unavailable field is set to
        "Data unavailable" rather than empty string or "None".
    """
    cache_key = f"overview:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    data = _fetch({"function": "OVERVIEW", "symbol": symbol.upper()})

    # Debug: log top-level keys so we can see what Alpha Vantage returned
    logger.info(f"OVERVIEW raw keys for {symbol}: {list(data.keys())[:15]}")
    print(f"[DEBUG] OVERVIEW sample for {symbol}: "
          f"PERatio={data.get('PERatio')} EPS={data.get('EPS')} "
          f"MarketCap={data.get('MarketCapitalization')} "
          f"RevenueTTM={data.get('RevenueTTM')} "
          f"52WeekHigh={data.get('52WeekHigh')}")

    result = {
        "name":                 _clean(data.get("Name")),
        "sector":               _clean(data.get("Sector")),
        "industry":             _clean(data.get("Industry")),
        "description":          _clean(data.get("Description")),
        "market_cap":           _clean(data.get("MarketCapitalization")),
        "pe_ratio":             _clean(data.get("PERatio")),
        "eps":                  _clean(data.get("EPS")),
        "revenue_ttm":          _clean(data.get("RevenueTTM")),
        "profit_margin":        _clean(data.get("ProfitMargin")),
        "beta":                 _clean(data.get("Beta")),
        "52_week_high":         _clean(data.get("52WeekHigh")),
        "52_week_low":          _clean(data.get("52WeekLow")),
        "50_day_ma":            _clean(data.get("50DayMovingAverage")),
        "200_day_ma":           _clean(data.get("200DayMovingAverage")),
        "dividend_yield":       _clean(data.get("DividendYield")),
        "analyst_target_price": _clean(data.get("AnalystTargetPrice")),
        "forward_pe":           _clean(data.get("ForwardPE")),
        "price_to_book":        _clean(data.get("PriceToBookRatio")),
        "ev_to_ebitda":         _clean(data.get("EVToEBITDA")),
    }

    cache.set(cache_key, result)
    return result


def get_news(symbol: str) -> list:
    """
    Fetch the latest news and sentiment data for a stock symbol.
    Requires Alpha Vantage premium plan — returns empty list on free tier.

    Args:
        symbol: The stock ticker symbol.

    Returns:
        List of article dicts, or empty list if unavailable.
    """
    cache_key = f"news:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    data = _fetch({
        "function": "NEWS_SENTIMENT",
        "tickers": symbol.upper(),
        "limit": 10,
        "sort": "LATEST",
    })

    articles = []
    for item in data.get("feed", [])[:10]:
        ticker_sentiment = "Neutral"
        ticker_score = 0
        for ts in item.get("ticker_sentiment", []):
            if ts.get("ticker", "").upper() == symbol.upper():
                ticker_sentiment = ts.get("ticker_sentiment_label", "Neutral")
                try:
                    ticker_score = float(ts.get("ticker_sentiment_score", 0))
                except (ValueError, TypeError):
                    ticker_score = 0

        articles.append({
            "title":                   item.get("title", "N/A"),
            "summary":                 item.get("summary", "N/A"),
            "source":                  item.get("source", "N/A"),
            "url":                     item.get("url", ""),
            "published_at":            item.get("time_published", "N/A"),
            "overall_sentiment":       item.get("overall_sentiment_label", "Neutral"),
            "overall_sentiment_score": item.get("overall_sentiment_score", 0),
            "ticker_sentiment":        ticker_sentiment,
            "ticker_sentiment_score":  ticker_score,
        })

    cache.set(cache_key, articles)
    return articles


def get_news_rss(symbol: str) -> list:
    """
    Fetch recent news headlines via Yahoo Finance RSS — free fallback.

    Used when Alpha Vantage NEWS_SENTIMENT is unavailable (premium only).

    Args:
        symbol: The stock ticker symbol.

    Returns:
        List of article dicts with title, summary, source, published_at.
    """
    cache_key = f"rss_news:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    url = (
        f"https://feeds.finance.yahoo.com/rss/2.0/headline"
        f"?s={symbol.upper()}&region=US&lang=en-US"
    )
    try:
        resp = requests.get(url, timeout=10, headers={"User-Agent": "FinSightAI/1.0"})
        resp.raise_for_status()
        root = ET.fromstring(resp.content)
        channel = root.find("channel")
        if channel is None:
            return []

        articles = []
        for item in channel.findall("item")[:10]:
            title    = item.findtext("title", "N/A")
            desc     = item.findtext("description", "N/A")
            desc_clean = re.sub(r"<[^>]+>", "", desc).strip()
            pub_date = item.findtext("pubDate", "N/A")
            articles.append({
                "title":                   title,
                "summary":                 desc_clean[:400],
                "source":                  "Yahoo Finance",
                "published_at":            pub_date,
                "overall_sentiment":       "Neutral",
                "overall_sentiment_score": 0,
                "ticker_sentiment":        "Neutral",
                "ticker_sentiment_score":  0,
            })

        cache.set(cache_key, articles)
        return articles

    except Exception as e:
        logger.warning(f"Yahoo RSS fetch failed for {symbol}: {e}")
        return []


def get_technical_indicators(symbol: str) -> dict:
    """
    Fetch RSI (14-day) and MACD technical indicators for a stock symbol.

    Uses list(series.keys())[0] to get the most recent date, relying on
    Alpha Vantage's newest-first ordering of its JSON response.

    Args:
        symbol: The stock ticker symbol.

    Returns:
        Dict with keys: rsi, rsi_date, macd, macd_signal, macd_hist, macd_date.
    """
    cache_key = f"technicals:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    result = {}

    # --- RSI (14-period daily) ---
    try:
        rsi_data = _fetch({
            "function":    "RSI",
            "symbol":      symbol.upper(),
            "interval":    "daily",
            "time_period": 14,
            "series_type": "close",
        })
        rsi_series = rsi_data.get("Technical Analysis: RSI", {})
        print(f"[DEBUG] RSI series length for {symbol}: {len(rsi_series)}")
        if rsi_series:
            # Alpha Vantage returns newest date first
            latest_date = list(rsi_series.keys())[0]
            result["rsi"]      = rsi_series[latest_date]["RSI"]
            result["rsi_date"] = latest_date
            print(f"[DEBUG] RSI for {symbol}: {result['rsi']} on {latest_date}")
        else:
            result["rsi"] = "Data unavailable"
    except RuntimeError as e:
        logger.warning(f"RSI fetch failed for {symbol}: {e}")
        result["rsi"] = "Data unavailable"

    # --- MACD (daily, default 12/26/9) ---
    try:
        macd_data = _fetch({
            "function":    "MACD",
            "symbol":      symbol.upper(),
            "interval":    "daily",
            "series_type": "close",
        })
        macd_series = macd_data.get("Technical Analysis: MACD", {})
        print(f"[DEBUG] MACD series length for {symbol}: {len(macd_series)}")
        if macd_series:
            latest_date = list(macd_series.keys())[0]
            latest = macd_series[latest_date]
            result["macd"]        = latest["MACD"]
            result["macd_signal"] = latest["MACD_Signal"]
            result["macd_hist"]   = latest["MACD_Hist"]
            result["macd_date"]   = latest_date
            print(f"[DEBUG] MACD for {symbol}: {result['macd']} signal={result['macd_signal']} on {latest_date}")
        else:
            result["macd"] = "Data unavailable"
    except RuntimeError as e:
        logger.warning(f"MACD fetch failed for {symbol}: {e}")
        result["macd"] = "Data unavailable"

    cache.set(cache_key, result)
    return result


def get_daily_prices(symbol: str) -> dict:
    """
    Fetch up to 200 days of daily closing prices and compute moving averages.

    Uses the TIME_SERIES_DAILY endpoint with full output to get enough history
    for a 200-day SMA calculation.

    Args:
        symbol: The stock ticker symbol.

    Returns:
        Dict with keys:
          - prices: list of {date, open, high, low, close, volume} (newest-first, up to 200 days)
          - sma_50:  float, 50-day simple moving average of closing prices
          - sma_200: float, 200-day simple moving average (or None if < 200 days available)
          - current_vs_sma50:  "above" | "below" | "N/A"
          - current_vs_sma200: "above" | "below" | "N/A"
    """
    cache_key = f"daily:{symbol.upper()}"
    cached = cache.get(cache_key)
    if cached:
        return cached

    data = _fetch({
        "function":   "TIME_SERIES_DAILY",
        "symbol":     symbol.upper(),
        "outputsize": "full",  # up to 20 years; we'll take the first 200 trading days
    })

    series = data.get("Time Series (Daily)", {})

    # Alpha Vantage returns newest-first when using the API directly
    all_dates = list(series.keys())[:200]  # cap at 200

    prices = []
    closes = []
    for date in all_dates:
        day = series[date]
        close_val = day.get("4. close", "")
        prices.append({
            "date":   date,
            "open":   _clean(day.get("1. open")),
            "high":   _clean(day.get("2. high")),
            "low":    _clean(day.get("3. low")),
            "close":  _clean(day.get("4. close")),
            "volume": _clean(day.get("5. volume")),
        })
        try:
            closes.append(float(close_val))
        except (ValueError, TypeError):
            pass

    # Calculate SMAs from closing prices (index 0 = most recent)
    sma_50  = round(sum(closes[:50])  / 50,  2) if len(closes) >= 50  else None
    sma_200 = round(sum(closes[:200]) / 200, 2) if len(closes) >= 200 else None
    current_price = closes[0] if closes else None

    def vs_sma(price, sma):
        if price is None or sma is None:
            return "N/A"
        return "above" if price > sma else "below"

    result = {
        "prices":            prices,
        "sma_50":            sma_50,
        "sma_200":           sma_200,
        "current_vs_sma50":  vs_sma(current_price, sma_50),
        "current_vs_sma200": vs_sma(current_price, sma_200),
    }

    print(f"[DEBUG] Daily prices for {symbol}: {len(prices)} days, "
          f"SMA50={sma_50}, SMA200={sma_200}")

    cache.set(cache_key, result)
    return result
