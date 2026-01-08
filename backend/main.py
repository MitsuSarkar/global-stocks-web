from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
import yfinance as yf
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
COUNTRIES_PATH = DATA_DIR / "countries.json"

app = FastAPI(title="Global Stocks API")

# CORS (dev)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # in production: set your frontend origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def _load_countries() -> List[Dict[str, Any]]:
    if not COUNTRIES_PATH.exists():
        raise RuntimeError(f"Missing {COUNTRIES_PATH}")
    with COUNTRIES_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)

def _normalize_yf_df(df: pd.DataFrame) -> pd.DataFrame:
    """
    yfinance can return:
      - normal columns: Open High Low Close Volume
      - MultiIndex columns in some cases: ('Close', 'SPY') etc.
    This function flattens columns safely.
    """
    if df is None or df.empty:
        return df

    if isinstance(df.columns, pd.MultiIndex):
        # take first level (Open/Close/...) and lowercase it
        df.columns = [str(c[0]).lower().replace(" ", "_") for c in df.columns.to_list()]
    else:
        df.columns = [str(c).lower().replace(" ", "_") for c in df.columns]

    return df

def fetch_history(symbol: str, start: str, end: str, interval: str = "1d") -> pd.DataFrame:
    try:
        df = yf.download(symbol, start=start, end=end, interval=interval, auto_adjust=False, progress=False)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"yfinance download error: {e}")

    if df is None or df.empty:
        return pd.DataFrame()

    df = _normalize_yf_df(df)

    # Ensure index is datetime
    df = df.reset_index()
    if "date" not in df.columns:
        # yfinance uses 'Date' before reset; after normalization might be 'date' or 'datetime'
        if "datetime" in df.columns:
            df = df.rename(columns={"datetime": "date"})
        elif "date" not in df.columns and "Date" in df.columns:
            df = df.rename(columns={"Date": "date"})

    if "date" not in df.columns:
        raise HTTPException(status_code=500, detail="Could not find date column in yfinance data.")

    # keep only typical columns
    keep = [c for c in ["date", "open", "high", "low", "close", "adj_close", "volume"] if c in df.columns]
    df = df[keep].copy()

    # standardize types
    df["date"] = pd.to_datetime(df["date"]).dt.strftime("%Y-%m-%d")
    for c in ["open", "high", "low", "close", "adj_close", "volume"]:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")

    return df

def compute_metrics(df: pd.DataFrame) -> Dict[str, Any]:
    if df is None or df.empty or "close" not in df.columns:
        return {}

    closes = df["close"].dropna().astype(float)
    if len(closes) < 5:
        return {}

    # Daily returns
    rets = closes.pct_change().dropna()
    if len(rets) < 5:
        return {}

    # CAGR
    start_price = closes.iloc[0]
    end_price = closes.iloc[-1]
    n_days = len(closes)
    years = n_days / 252.0
    cagr = (end_price / start_price) ** (1 / years) - 1 if years > 0 else np.nan

    # Volatility (annualized)
    vol = rets.std() * np.sqrt(252)

    # Max drawdown
    cum = (1 + rets).cumprod()
    peak = cum.cummax()
    dd = cum / peak - 1
    max_dd = float(dd.min())

    # last close
    last_close = float(end_price)

    return {
        "cagr": float(cagr) if np.isfinite(cagr) else None,
        "volatility": float(vol) if np.isfinite(vol) else None,
        "max_drawdown": float(max_dd) if np.isfinite(max_dd) else None,
        "last_close": last_close,
    }

@app.get("/api/health")
def health():
    return {"ok": True}

@app.get("/api/countries")
def get_countries():
    countries = _load_countries()
    # ensure keys exist
    for c in countries:
        c.setdefault("popular", [])
    return {"countries": countries}

@app.get("/api/presets")
def get_presets(code: str = Query(..., description="Country code, e.g. IN, US")):
    countries = _load_countries()
    code_u = code.strip().upper()
    for c in countries:
        if str(c.get("code", "")).upper() == code_u:
            return {
                "country": c.get("country"),
                "code": c.get("code"),
                "proxy": c.get("proxy"),
                "popular": c.get("popular", []),
            }
    raise HTTPException(status_code=404, detail=f"Unknown country code: {code_u}")

@app.get("/api/prices")
def get_prices(
    symbol: str = Query(...),
    start: str = Query(...),
    end: str = Query(...),
    interval: str = Query("1d"),
):
    df = fetch_history(symbol, start, end, interval)
    if df.empty:
        return {"symbol": symbol, "rows": []}
    return {"symbol": symbol, "rows": df.to_dict(orient="records")}

@app.get("/api/metrics")
def get_metrics(
    symbol: str = Query(...),
    start: str = Query(...),
    end: str = Query(...),
    interval: str = Query("1d"),
):
    df = fetch_history(symbol, start, end, interval)
    if df.empty:
        return {"symbol": symbol, "metrics": {}}
    m = compute_metrics(df)
    return {"symbol": symbol, "metrics": m}
