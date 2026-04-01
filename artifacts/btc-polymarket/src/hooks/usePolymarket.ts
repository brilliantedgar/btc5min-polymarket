import { useState, useEffect, useRef, useCallback } from "react";

export interface Market {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  endDate: string;
  liquidity: number;
  startDate: string;
  outcomes: string[];
  outcomePrices: string[];
  volume: number;
  active: boolean;
  closed: boolean;
  groupItemTitle: string;
  groupItemThreshold: string;
  orderMinSize: number;
  volumeNum: number;
  liquidityNum: number;
}

export interface PricePoint {
  timestamp: number;
  upPrice: number;
  downPrice: number;
  btcPrice?: number;
}

export interface MarketSignal {
  direction: "UP" | "DOWN" | "NEUTRAL";
  confidence: number;
  reason: string;
  edgeScore: number;
  factors: string[];
}

export interface RecentResult {
  timestamp: number;
  direction: "UP" | "DOWN";
  won: boolean;
  upPrice: number;
  downPrice: number;
}

export interface BtcData {
  price: number | null;
  change24h: number | null;
}

const API_BASE = "/api";

function computeSignal(history: PricePoint[], btcData?: BtcData): MarketSignal {
  if (history.length < 3) {
    return { direction: "NEUTRAL", confidence: 0, reason: "Collecting data...", edgeScore: 0, factors: [] };
  }

  const latest = history[history.length - 1];
  const prev = history[history.length - 2];
  const older = history[history.length - 3];

  const upPrice = latest.upPrice;
  const downPrice = latest.downPrice;

  const upMomentum = latest.upPrice - prev.upPrice;
  const upAcceleration = (latest.upPrice - prev.upPrice) - (prev.upPrice - older.upPrice);
  const upDeviation = upPrice - 0.5;
  const impliedSum = upPrice + downPrice;
  const spread = Math.abs(1 - impliedSum);

  let score = 0;
  const factors: string[] = [];

  // Momentum
  if (upMomentum > 0.025) {
    score += 0.35;
    factors.push(`UP momentum +${(upMomentum * 100).toFixed(1)}¢`);
  } else if (upMomentum > 0.01) {
    score += 0.15;
    factors.push(`Mild UP momentum +${(upMomentum * 100).toFixed(1)}¢`);
  } else if (upMomentum < -0.025) {
    score -= 0.35;
    factors.push(`DOWN momentum ${(upMomentum * 100).toFixed(1)}¢`);
  } else if (upMomentum < -0.01) {
    score -= 0.15;
    factors.push(`Mild DOWN momentum ${(upMomentum * 100).toFixed(1)}¢`);
  }

  // Acceleration
  if (upAcceleration > 0.01) {
    score += 0.15;
    factors.push("Momentum accelerating UP");
  } else if (upAcceleration < -0.01) {
    score -= 0.15;
    factors.push("Momentum accelerating DOWN");
  }

  // Strong consensus
  if (upPrice > 0.68) {
    score += 0.3;
    factors.push(`Strong UP consensus: ${(upPrice * 100).toFixed(0)}%`);
  } else if (upPrice > 0.58) {
    score += 0.15;
    factors.push(`Moderate UP lean: ${(upPrice * 100).toFixed(0)}%`);
  } else if (upPrice < 0.32) {
    score -= 0.3;
    factors.push(`Strong DOWN consensus: ${(downPrice * 100).toFixed(0)}%`);
  } else if (upPrice < 0.42) {
    score -= 0.15;
    factors.push(`Moderate DOWN lean: ${(downPrice * 100).toFixed(0)}%`);
  }

  // Mean reversion (contrarian)
  if (upPrice > 0.82) {
    score -= 0.25;
    factors.push("Overbought — snap-back risk");
  } else if (upPrice < 0.18) {
    score += 0.25;
    factors.push("Oversold — bounce risk");
  }

  // Tight spread = market conviction
  if (spread < 0.04 && Math.abs(upDeviation) > 0.08) {
    if (upDeviation > 0) {
      score += 0.1;
      factors.push("Tight spread + UP bias");
    } else {
      score -= 0.1;
      factors.push("Tight spread + DOWN bias");
    }
  }

  // BTC 24h trend signal
  if (btcData?.change24h != null) {
    if (btcData.change24h > 3) {
      score += 0.1;
      factors.push(`BTC bullish 24h: +${btcData.change24h.toFixed(1)}%`);
    } else if (btcData.change24h < -3) {
      score -= 0.1;
      factors.push(`BTC bearish 24h: ${btcData.change24h.toFixed(1)}%`);
    }
  }

  const rawConfidence = Math.min(Math.abs(score) * 100, 95);
  const direction = score > 0.18 ? "UP" : score < -0.18 ? "DOWN" : "NEUTRAL";
  const edgeScore = Math.round(rawConfidence);
  const topReason = factors.length > 0 ? factors[0] : "Balanced market — wait for edge";

  return {
    direction,
    confidence: rawConfidence,
    reason: topReason,
    edgeScore,
    factors,
  };
}

function makeSimulatedPoint(prev?: PricePoint): PricePoint {
  const lastUp = prev?.upPrice ?? 0.48;
  const drift = (Math.random() - 0.5) * 0.06;
  const up = Math.max(0.05, Math.min(0.95, lastUp + drift));
  return {
    timestamp: Date.now(),
    upPrice: parseFloat(up.toFixed(3)),
    downPrice: parseFloat((1 - up - 0.015 - Math.random() * 0.01).toFixed(3)),
  };
}

export function usePolymarketBTC() {
  const [markets, setMarkets] = useState<Market[]>([]);
  const [activeMarket, setActiveMarket] = useState<Market | null>(null);
  const [priceHistory, setPriceHistory] = useState<PricePoint[]>([]);
  const [signal, setSignal] = useState<MarketSignal>({
    direction: "NEUTRAL",
    confidence: 0,
    reason: "Fetching data...",
    edgeScore: 0,
    factors: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [recentResults, setRecentResults] = useState<RecentResult[]>([]);
  const [isSimulated, setIsSimulated] = useState(false);
  const [btcData, setBtcData] = useState<BtcData>({ price: null, change24h: null });

  const historyRef = useRef<PricePoint[]>([]);
  const activeMarketRef = useRef<Market | null>(null);
  const btcDataRef = useRef<BtcData>({ price: null, change24h: null });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    activeMarketRef.current = activeMarket;
  }, [activeMarket]);

  useEffect(() => {
    btcDataRef.current = btcData;
  }, [btcData]);

  const generateSimulatedHistory = useCallback(() => {
    const results: RecentResult[] = [];
    const now = Date.now();
    for (let i = 0; i < 20; i++) {
      const upP = 0.35 + Math.random() * 0.30;
      const direction = Math.random() > 0.5 ? "UP" : "DOWN";
      const correct = Math.random() > 0.45;
      results.unshift({
        timestamp: now - (i + 1) * 5 * 60 * 1000,
        direction,
        won: correct,
        upPrice: upP,
        downPrice: 1 - upP - 0.02,
      });
    }
    setRecentResults(results);
  }, []);

  const addPricePoint = useCallback((point: PricePoint) => {
    historyRef.current = [...historyRef.current.slice(-29), point];
    setPriceHistory([...historyRef.current]);
    setSignal(computeSignal(historyRef.current, btcDataRef.current));
    setLastUpdated(new Date());
  }, []);

  const fetchBtcPrice = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/polymarket/btc-price`);
      if (!r.ok) return;
      const data = await r.json();
      const updated: BtcData = { price: data.price, change24h: data.change24h };
      setBtcData(updated);
      btcDataRef.current = updated;
    } catch {
      // silent
    }
  }, []);

  const fetchMarkets = useCallback(async (): Promise<boolean> => {
    try {
      const r = await fetch(`${API_BASE}/polymarket/btc-markets`);
      if (!r.ok) throw new Error("API error");
      const data = await r.json() as Market[];

      // Filter for active 5-min up/down markets
      const fiveMinMarkets = data.filter((m) => {
        const text = `${m.question || ""} ${m.groupItemTitle || ""}`.toLowerCase();
        return text.includes("5 min") || text.includes("5-min") || text.includes("up or down");
      });

      const targetMarkets = fiveMinMarkets.length > 0 ? fiveMinMarkets : data;

      setMarkets(targetMarkets);

      if (targetMarkets.length > 0) {
        const first = targetMarkets[0];
        setActiveMarket(first);
        activeMarketRef.current = first;

        const prices = first.outcomePrices;
        if (prices && prices.length >= 2) {
          const up = parseFloat(prices[0]) || 0.5;
          const down = parseFloat(prices[1]) || 0.5;
          addPricePoint({ timestamp: Date.now(), upPrice: up, downPrice: down, btcPrice: btcDataRef.current.price || undefined });
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [addPricePoint]);

  const refreshData = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/polymarket/btc-markets`);
      if (!r.ok) throw new Error();
      const data = await r.json() as Market[];

      const fiveMinMarkets = data.filter((m) => {
        const text = `${m.question || ""} ${m.groupItemTitle || ""}`.toLowerCase();
        return text.includes("5 min") || text.includes("5-min") || text.includes("up or down");
      });

      const targetMarkets = fiveMinMarkets.length > 0 ? fiveMinMarkets : data;

      if (targetMarkets.length > 0) {
        const current = activeMarketRef.current;
        const market = current
          ? targetMarkets.find((m) => m.id === current.id) || targetMarkets[0]
          : targetMarkets[0];

        const prices = market.outcomePrices;
        if (prices && prices.length >= 2) {
          const up = parseFloat(prices[0]) || 0.5;
          const down = parseFloat(prices[1]) || 0.5;
          addPricePoint({ timestamp: Date.now(), upPrice: up, downPrice: down, btcPrice: btcDataRef.current.price || undefined });
        }

        setActiveMarket(market);
        setMarkets(targetMarkets);
        setIsSimulated(false);
        setError(null);
      } else if (isSimulated) {
        // Keep simulating if no live market
        const prev = historyRef.current[historyRef.current.length - 1];
        addPricePoint(makeSimulatedPoint(prev));
      }
    } catch {
      if (isSimulated) {
        const prev = historyRef.current[historyRef.current.length - 1];
        addPricePoint(makeSimulatedPoint(prev));
      }
    }
  }, [addPricePoint, isSimulated]);

  useEffect(() => {
    generateSimulatedHistory();
    fetchBtcPrice();

    fetchMarkets().then((success) => {
      if (!success) {
        setIsSimulated(true);
        setError("No active Bitcoin 5-min Up/Down markets found on Polymarket. Showing simulated data.");

        const pts: PricePoint[] = [];
        let prev: PricePoint | undefined;
        for (let i = 0; i < 8; i++) {
          const pt = makeSimulatedPoint(prev);
          pt.timestamp = Date.now() - (8 - i) * 15000;
          pts.push(pt);
          prev = pt;
        }
        historyRef.current = pts;
        setPriceHistory([...pts]);
        setSignal(computeSignal(pts, btcDataRef.current));
        setLastUpdated(new Date());
      } else {
        setError(null);
        setIsSimulated(false);
      }
      setLoading(false);
    });

    intervalRef.current = setInterval(refreshData, 15000);

    // Refresh BTC price every 60s
    const btcInterval = setInterval(fetchBtcPrice, 60000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      clearInterval(btcInterval);
    };
  }, []);

  return {
    markets,
    activeMarket,
    setActiveMarket,
    priceHistory,
    signal,
    loading,
    error,
    lastUpdated,
    recentResults,
    isSimulated,
    btcData,
    refresh: refreshData,
  };
}
