from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from app.services.data import fetch_price_data, fetch_quote

router = APIRouter()

@router.get("/timeseries")
async def timeseries(symbol: str = Query(..., description="BIST sembolü, ör: THYAO.IS"),
                     period: str = Query("6mo", description="1mo,3mo,6mo,1y,2y,5y,max"),
                     interval: str = Query("1d", description="1d,1h,15m")):
    try:
        df = await fetch_price_data(symbol, period=period, interval=interval)
        return {
            "symbol": symbol,
            "period": period,
            "interval": interval,
            "data": df.reset_index().assign(
                date=lambda x: x["Date"].astype(str)
            )[ ["date", "Open", "High", "Low", "Close", "Volume"] ].to_dict(orient="records")
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/quote")
async def quote(symbol: str = Query(...)):
    try:
        q = await fetch_quote(symbol)
        return q
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
