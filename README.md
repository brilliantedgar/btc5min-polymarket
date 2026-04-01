# BTC Polymarket Analyzer

A real-time Bitcoin Up/Down signal dashboard for Polymarket's 5-minute BTC rounds. Tracks live BTC price from Coinbase, computes technical signals (EMA crossover, RSI, momentum, volume), and shows a Polymarket-style countdown ring synced to UTC round boundaries.

---

## Running Locally

### Prerequisites

| Tool | Minimum version |
|------|----------------|
| Node.js | 20 |
| pnpm | 9 |

Install pnpm if you don't have it:

```bash
npm install -g pnpm
```

### 1. Clone and install dependencies

```bash
git clone <your-repo-url>
cd <repo-folder>
pnpm install
```

### 2. Start the API server

The backend fetches live BTC data from Coinbase and serves it on port **3001**.

```bash
PORT=3001 pnpm --filter @workspace/api-server run dev
```

You should see:
```
Server listening on port 3001
```

You can verify it works:
```bash
curl http://localhost:3001/api/btc/price
curl http://localhost:3001/api/btc/candles
```

### 3. Start the frontend

Open a second terminal. The frontend dev server runs on port **5173** and automatically proxies all `/api/...` requests to the API server on port 3001.

```bash
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/btc-polymarket run dev
```

Then open **http://localhost:5173** in your browser.

> If your API server is on a different port, set `VITE_API_URL` to override the proxy target:
> ```bash
> PORT=5173 BASE_PATH=/ VITE_API_URL=http://localhost:4000 pnpm --filter @workspace/btc-polymarket run dev
> ```

---

## Environment variables

| Variable | Service | Default | Description |
|----------|---------|---------|-------------|
| `PORT` | API server | — | Port the Express server listens on |
| `PORT` | Frontend | `5173` | Port the Vite dev server listens on |
| `BASE_PATH` | Frontend | `/` | URL base path (e.g. `/btc` for sub-path hosting) |
| `VITE_API_URL` | Frontend | `http://localhost:3001` | API server origin for the Vite dev proxy |

---

## Project structure

```
.
├── artifacts/
│   ├── api-server/          # Express API — fetches Coinbase data, proxies Polymarket
│   │   └── src/routes/
│   │       └── polymarket.ts    # /api/btc/candles, /api/btc/price
│   └── btc-polymarket/      # React + Vite frontend dashboard
│       └── src/
│           ├── hooks/
│           │   └── usePolymarket.ts   # Data fetching + technical analysis + win-rate tracker
│           └── pages/
│               └── Dashboard.tsx     # UI: signal card, countdown ring, charts, win-rate panel
└── README.md
```

---

## Production build

Build both services for production:

```bash
# Build API server (outputs to artifacts/api-server/dist/)
pnpm --filter @workspace/api-server run build

# Build frontend (outputs to artifacts/btc-polymarket/dist/public/)
BASE_PATH=/ pnpm --filter @workspace/btc-polymarket run build
```

Serve the frontend static files with any static file server, and point its `/api` proxy to the running API server. Example with [serve](https://github.com/vercel/serve):

```bash
# Start API server
PORT=3001 node artifacts/api-server/dist/index.mjs

# Serve frontend (add a reverse proxy in front to forward /api to port 3001)
npx serve artifacts/btc-polymarket/dist/public -p 8080
```

For a one-command production setup, use a reverse proxy (Caddy, nginx, or Traefik) to route `/api` → port 3001 and everything else → the static `dist/public` folder.

---

## How it works

- **Candles**: fetches 90 one-minute OHLCV candles from Coinbase Exchange (`/products/BTC-USD/candles`)
- **Signals**: computes EMA5/20 crossover, RSI(14), momentum, volume ratio, and candle body strength; combines them into an edge score out of 100
- **Countdown**: reads system clock and calculates time remaining in the current UTC 5-minute window (aligned to Polymarket's round boundaries)
- **Win-rate tracking**: records every UP/DOWN signal with Edge ≥ 35 to `localStorage`, resolves outcomes after 5 minutes using real candle data
