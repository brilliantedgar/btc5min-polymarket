import { Router, type IRouter } from "express";

const router: IRouter = Router();

async function fetchWithRetry(url: string, options?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      "User-Agent": "Mozilla/5.0 (compatible; BTCAnalyzer/1.0)",
      ...(options?.headers || {}),
    },
  });
  return res;
}

router.get("/polymarket/markets", async (req, res) => {
  try {
    const params = new URLSearchParams();
    params.set("active", "true");
    params.set("closed", "false");
    params.set("limit", "200");
    if (req.query.tag) params.set("tag", req.query.tag as string);

    const url = `https://gamma-api.polymarket.com/markets?${params.toString()}`;
    const response = await fetchWithRetry(url);

    if (!response.ok) {
      res.status(response.status).json({ error: "Upstream error", status: response.status });
      return;
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Failed to proxy Polymarket markets");
    res.status(502).json({ error: "Failed to reach Polymarket" });
  }
});

router.get("/polymarket/btc-markets", async (req, res) => {
  try {
    // Search multiple tags to find BTC 5-min markets
    const tags = ["crypto", "bitcoin", ""];
    const allMarkets: any[] = [];
    const seen = new Set<string>();

    for (const tag of tags) {
      const params = new URLSearchParams();
      params.set("active", "true");
      params.set("closed", "false");
      params.set("limit", "200");
      if (tag) params.set("tag", tag);

      const url = `https://gamma-api.polymarket.com/markets?${params.toString()}`;
      try {
        const r = await fetchWithRetry(url);
        if (r.ok) {
          const data = await r.json();
          for (const m of data) {
            if (!seen.has(m.id)) {
              seen.add(m.id);
              allMarkets.push(m);
            }
          }
        }
      } catch {
        // continue
      }
    }

    // Filter for BTC-related markets
    const btcMarkets = allMarkets.filter((m) => {
      const text = `${m.question || ""} ${m.groupItemTitle || ""} ${m.slug || ""}`.toLowerCase();
      return text.includes("btc") || text.includes("bitcoin");
    });

    res.json(btcMarkets);
  } catch (err) {
    req.log.error({ err }, "Failed to proxy BTC markets");
    res.status(502).json({ error: "Failed to reach Polymarket" });
  }
});

router.get("/polymarket/btc-price", async (req, res) => {
  try {
    // Fetch real BTC price from CoinGecko (no API key needed for basic)
    const r = await fetchWithRetry(
      "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true"
    );
    if (!r.ok) throw new Error("CoinGecko error");
    const data = await r.json();
    res.json({
      price: data.bitcoin?.usd ?? null,
      change24h: data.bitcoin?.usd_24h_change ?? null,
      lastUpdated: data.bitcoin?.last_updated_at ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch BTC price");
    res.status(502).json({ error: "Failed to fetch BTC price" });
  }
});

router.get("/polymarket/market/:conditionId/prices", async (req, res) => {
  try {
    const { conditionId } = req.params;
    const url = `https://clob.polymarket.com/markets/${conditionId}`;
    const response = await fetchWithRetry(url);

    if (!response.ok) {
      res.status(response.status).json({ error: "Upstream error" });
      return;
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    req.log.error({ err }, "Failed to proxy Polymarket CLOB");
    res.status(502).json({ error: "Failed to reach Polymarket CLOB" });
  }
});

export default router;
