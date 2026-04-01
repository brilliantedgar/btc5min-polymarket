import { Router, type IRouter } from "express";

const router: IRouter = Router();

async function fetchJSON(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; BTCAnalyzer/1.0)",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// BTC 1-minute candles from Coinbase public API — no auth needed
router.get("/btc/candles", async (req, res) => {
  try {
    const now = Math.floor(Date.now() / 1000);
    const start = now - 90 * 60; // last 90 minutes
    const url = `https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=60&start=${start}&end=${now}`;
    const data = await fetchJSON(url);
    // data: array of [timestamp, low, high, open, close, volume]
    // Sort ascending by timestamp
    const sorted = (data as number[][]).sort((a, b) => a[0] - b[0]);
    res.json(sorted);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch BTC candles");
    res.status(502).json({ error: "Failed to fetch candle data" });
  }
});

// Current BTC spot price from Coinbase
router.get("/btc/price", async (req, res) => {
  try {
    const [spotData, statsData] = await Promise.all([
      fetchJSON("https://api.coinbase.com/v2/prices/BTC-USD/spot"),
      fetchJSON("https://api.exchange.coinbase.com/products/BTC-USD/stats"),
    ]);
    res.json({
      price: parseFloat(spotData.data?.amount ?? "0"),
      open24h: parseFloat(statsData.open ?? "0"),
      high24h: parseFloat(statsData.high ?? "0"),
      low24h: parseFloat(statsData.low ?? "0"),
      volume24h: parseFloat(statsData.volume ?? "0"),
      change24h: ((parseFloat(spotData.data?.amount ?? "0") - parseFloat(statsData.open ?? "0")) / parseFloat(statsData.open ?? "1")) * 100,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch BTC price");
    res.status(502).json({ error: "Failed to fetch BTC price" });
  }
});

// Polymarket BTC markets (proxy to avoid CORS)
router.get("/btc/polymarket-markets", async (req, res) => {
  try {
    const data = await fetchJSON("https://gamma-api.polymarket.com/markets?active=true&closed=false&limit=200&tag=crypto");
    const btcMarkets = (data as any[]).filter((m) => {
      const text = `${m.question || ""} ${m.groupItemTitle || ""}`.toLowerCase();
      return text.includes("btc") || text.includes("bitcoin");
    });
    res.json(btcMarkets);
  } catch (err) {
    req.log.error({ err }, "Failed to fetch Polymarket markets");
    res.status(502).json({ error: "Failed to reach Polymarket" });
  }
});

export default router;
