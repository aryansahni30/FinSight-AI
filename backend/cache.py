"""
cache.py — SQLite-based caching layer for Alpha Vantage API responses.

Stores API responses with timestamps and serves cached data for up to 1 hour,
preserving the Alpha Vantage free tier limit of 25 calls/day.
"""

import sqlite3
import json
import time
import os

# Path to the SQLite cache database file
DB_PATH = os.path.join(os.path.dirname(__file__), "cache.db")

# Cache time-to-live: 1 hour in seconds
CACHE_TTL = 3600


def _get_connection():
    """
    Create and return a connection to the SQLite cache database.
    Initializes the cache table if it does not already exist.
    """
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS cache (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            timestamp INTEGER NOT NULL
        )
    """)
    conn.commit()
    return conn


def get(key: str):
    """
    Retrieve a cached value by key if it is still within the TTL window.

    Args:
        key: The cache key to look up.

    Returns:
        The deserialized Python object if the cache is fresh, otherwise None.
    """
    conn = _get_connection()
    try:
        cursor = conn.execute(
            "SELECT value, timestamp FROM cache WHERE key = ?", (key,)
        )
        row = cursor.fetchone()
        if row is None:
            return None

        value_str, timestamp = row
        age = time.time() - timestamp

        if age > CACHE_TTL:
            # Cached data is stale — treat as a miss
            return None

        return json.loads(value_str)
    finally:
        conn.close()


def set(key: str, value) -> None:
    """
    Store a value in the cache with the current timestamp.

    Args:
        key: The cache key to store under.
        value: Any JSON-serializable Python object to cache.
    """
    conn = _get_connection()
    try:
        conn.execute(
            "INSERT OR REPLACE INTO cache (key, value, timestamp) VALUES (?, ?, ?)",
            (key, json.dumps(value), int(time.time())),
        )
        conn.commit()
    finally:
        conn.close()


def clear_expired() -> int:
    """
    Delete all cache entries that are older than CACHE_TTL seconds.

    Returns:
        The number of rows deleted.
    """
    conn = _get_connection()
    try:
        cutoff = int(time.time()) - CACHE_TTL
        cursor = conn.execute("DELETE FROM cache WHERE timestamp < ?", (cutoff,))
        conn.commit()
        return cursor.rowcount
    finally:
        conn.close()
