import asyncio
from typing import Dict
import pandas as pd
import yfinance as yf

# yfinance works sync; wrap in thread to avoid blocking
async def fetch_price_data(symbol: str, period: str = "6mo", interval: str = "1d") -> pd.DataFrame:
    def _load():
        return yf.Ticker(symbol).history(period=period, interval=interval, auto_adjust=False)
    df: pd.DataFrame = await asyncio.to_thread(_load)
    if df is None or df.empty:
        raise ValueError(f"No data for symbol {symbol}")
    # Ensure Date index name for consistent output
    if df.index.name is None:
        df.index.name = "Date"
    return df

async def fetch_quote(symbol: str) -> Dict:
    def _load():
        t = yf.Ticker(symbol)
        info = t.fast_info if hasattr(t, "fast_info") else {}
        return {
            "symbol": symbol,
            "currency": getattr(info, "currency", None) if not isinstance(info, dict) else info.get("currency"),
            "lastPrice": getattr(info, "last_price", None) if not isinstance(info, dict) else info.get("last_price"),
            "open": getattr(info, "open", None) if not isinstance(info, dict) else info.get("open"),
            "previousClose": getattr(info, "previous_close", None) if not isinstance(info, dict) else info.get("previous_close"),
        }
    return await asyncio.to_thread(_load)
