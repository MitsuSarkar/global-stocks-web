# 🌍 Global Stocks Web Dashboard

A modern, interactive global stock market analysis web application built with FastAPI + React (Vite).
It enables users to analyze stock performance across multiple countries, visualize price movements, and explore key financial metrics in a beautiful, glassmorphic UI.

# 🚀 Features
## 📊 Market Analysis

Analyze stocks across multiple countries

Proxy ETFs for country-level exposure (e.g. SPY, INDA, EWU)

Support for individual stock symbols (AAPL, TSLA, RELIANCE.NS, etc.)

Adjustable time ranges (1M, 6M, 1Y, 5Y)

## 📈 Visualizations

Interactive price charts

Moving averages (20 / 50 day)

Daily returns

Drawdowns

Rolling volatility

Glassmorphic tooltips (dark & light mode compatible)

## 🎨 Modern UI / UX

Dark & Light mode

Accent color picker

Gradient background

Flutter-inspired, minimal design

Responsive (desktop & mobile friendly)

Smooth animations with Framer Motion

## ⚙️ Backend API

FastAPI-powered REST API

Endpoints for:

Countries

Price history

Financial metrics

Clean separation of frontend & backend

Easy to extend for ML / prediction models

## 🧱 Tech Stack
Frontend

React (Vite)

Recharts

Framer Motion

CSS (Glassmorphism + gradients)

Backend

Python

FastAPI

Uvicorn

yFinance / market data utilities

▶️ How to Run Locally

1️⃣ Backend (FastAPI)

cd backend

python -m venv .venv

.venv\Scripts\activate

pip install -r requirements.txt

uvicorn main:app --reload --port 8000


Backend will be live at:

http://127.0.0.1:8000

http://127.0.0.1:8000/docs

2️⃣ Frontend (React + Vite)

cd frontend

npm install

npm run dev


Frontend will be live at:

http://localhost:5173

## 🔌 API Endpoints
| Endpoint         | Description              |
| ---------------- | ------------------------ |
| `/api/countries` | List supported countries |
| `/api/prices`    | Historical price data    |
| `/api/metrics`   | Financial metrics        |


## 🧠 Future Enhancements

Stock price prediction (ML models)

Portfolio comparison

Correlation & risk analysis

Export charts as images

Authentication & saved dashboards

Deployment (Vercel + Railway/Render)

📸 Screenshots
<img width="1917" height="895" alt="1" src="https://github.com/user-attachments/assets/bc57e34c-b61d-4e96-bfa1-9a32b7e5d0df" />
<img width="1900" height="898" alt="2" src="https://github.com/user-attachments/assets/c13a064e-f288-42ce-8d2c-50f111ed7911" />
<img width="616" height="908" alt="3" src="https://github.com/user-attachments/assets/558326c4-077c-4b83-9e5e-9681e6ab736f" />
<img width="1917" height="600" alt="4" src="https://github.com/user-attachments/assets/bdace596-c886-4217-9a25-778beb3a7c4d" />
<img width="612" height="293" alt="5" src="https://github.com/user-attachments/assets/28171085-fa5d-4ea4-b703-a866668e3453" />

## 👤 Author

Sumit Sarkar

Finance & Data Analytics | Full-Stack Projects

GitHub: https://github.com/MitsuSarkar

## ⭐ If you like this project

Give it a ⭐ on GitHub — it really helps!
