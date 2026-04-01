import { useState, useEffect, useRef } from "react";

export interface Candle {
  time: number;
  low: number;
  high: number;
  open: number;
  close: number;
  volume: number;
}

export interface BtcStats {
  price: number;
  open24h: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  change24h: number;
}

export interface TechnicalSignal {
  direction: "UP" | "DOWN" | "NEUTRAL";
  confidence: number;
  edgeScore: number;
  factors: { label: string; value: string; bullish: boolean | null }[];
  rsi: number;
  ema5: number;
  ema20: number;
  momentum: number;
  volumeRatio: number;
}

export interface SignalRecord {
  id: string;
  ts: number;
  direction: "UP" | "DOWN";
  edgeScore: number;
  entryPrice: number;
  exitPrice: number | null;
  exitTs: number | null;
  outcome: "WIN" | "LOSS" | "PUSH" | null;
  priceDelta: number | null;
}

export interface WinRateStats {
  total: number;
  wins: number;
  losses: number;
  pushes: number;
  pending: number;
  winRate: number;
  highEdgeWinRate: number;
  highEdgeTotal: number;
}

const STORAGE_KEY = "btc_signal_history_v2";
const RESOLVE_AFTER_MS = 5 * 60 * 1000; // 5 minutes
const MAX_HISTORY = 50;
const MIN_EDGE_TO_RECORD = 35;

function loadHistory(): SignalRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(history: SignalRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(-MAX_HISTORY)));
  } catch {}
}

function computeEMA(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i++) {
    ema.push(values[i] * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

function computeRSI(closes: number[], period = 14): number {
  if (closes.length < period + 1) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }
  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

export function computeSignal(candles: Candle[]): TechnicalSignal {
  const neutral: TechnicalSignal = {
    direction: "NEUTRAL",
    confidence: 0,
    edgeScore: 0,
    factors: [{ label: "Status", value: "Collecting data...", bullish: null }],
    rsi: 50,
    ema5: 0,
    ema20: 0,
    momentum: 0,
    volumeRatio: 1,
  };

  if (candles.length < 5) return neutral;

  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const last = candles[candles.length - 1];

  const ema5arr = computeEMA(closes, 5);
  const ema20arr = computeEMA(closes, Math.min(20, candles.length));
  const ema5 = ema5arr[ema5arr.length - 1];
  const ema20 = ema20arr[ema20arr.length - 1];

  const rsi = computeRSI(closes, Math.min(14, candles.length - 1));

  const momentumCandles = Math.min(5, candles.length - 1);
  const priceNow = last.close;
  const priceBefore = candles[candles.length - 1 - momentumCandles].close;
  const momentum = ((priceNow - priceBefore) / priceBefore) * 100;

  const avgVol = volumes.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, volumes.length);
  const volumeRatio = avgVol > 0 ? last.volume / avgVol : 1;

  const candleBody = last.close - last.open;
  const candleRange = last.high - last.low;
  const bodyRatio = candleRange > 0 ? Math.abs(candleBody) / candleRange : 0;

  const last3 = candles.slice(-3);
  const bullishCandles = last3.filter((c) => c.close > c.open).length;
  const bearishCandles = last3.filter((c) => c.close < c.open).length;

  let score = 0;
  const factors: { label: string; value: string; bullish: boolean | null }[] = [];

  const emaCross = ema5 - ema20;
  const emaPct = (emaCross / ema20) * 100;
  if (emaCross > 0) {
    score += emaPct > 0.05 ? 0.35 : 0.15;
    factors.push({ label: "EMA Cross", value: `EMA5 above EMA20 (+${emaPct.toFixed(3)}%)`, bullish: true });
  } else {
    score -= Math.abs(emaPct) > 0.05 ? 0.35 : 0.15;
    factors.push({ label: "EMA Cross", value: `EMA5 below EMA20 (${emaPct.toFixed(3)}%)`, bullish: false });
  }

  if (rsi > 70) {
    score -= 0.25;
    factors.push({ label: "RSI", value: `${rsi.toFixed(1)} — Overbought`, bullish: false });
  } else if (rsi > 55) {
    score += 0.2;
    factors.push({ label: "RSI", value: `${rsi.toFixed(1)} — Bullish zone`, bullish: true });
  } else if (rsi < 30) {
    score += 0.25;
    factors.push({ label: "RSI", value: `${rsi.toFixed(1)} — Oversold`, bullish: true });
  } else if (rsi < 45) {
    score -= 0.2;
    factors.push({ label: "RSI", value: `${rsi.toFixed(1)} — Bearish zone`, bullish: false });
  } else {
    factors.push({ label: "RSI", value: `${rsi.toFixed(1)} — Neutral`, bullish: null });
  }

  if (momentum > 0.15) {
    score += 0.3;
    factors.push({ label: "Momentum (5m)", value: `+${momentum.toFixed(3)}%`, bullish: true });
  } else if (momentum > 0.05) {
    score += 0.15;
    factors.push({ label: "Momentum (5m)", value: `+${momentum.toFixed(3)}%`, bullish: true });
  } else if (momentum < -0.15) {
    score -= 0.3;
    factors.push({ label: "Momentum (5m)", value: `${momentum.toFixed(3)}%`, bullish: false });
  } else if (momentum < -0.05) {
    score -= 0.15;
    factors.push({ label: "Momentum (5m)", value: `${momentum.toFixed(3)}%`, bullish: false });
  } else {
    factors.push({ label: "Momentum (5m)", value: `${momentum.toFixed(3)}% — Flat`, bullish: null });
  }

  if (volumeRatio > 1.5 && candleBody > 0) {
    score += 0.2;
    factors.push({ label: "Volume", value: `${volumeRatio.toFixed(1)}x avg — confirms UP`, bullish: true });
  } else if (volumeRatio > 1.5 && candleBody < 0) {
    score -= 0.2;
    factors.push({ label: "Volume", value: `${volumeRatio.toFixed(1)}x avg — confirms DOWN`, bullish: false });
  } else {
    factors.push({ label: "Volume", value: `${volumeRatio.toFixed(1)}x avg`, bullish: null });
  }

  if (bullishCandles === 3) {
    score += 0.15;
    factors.push({ label: "Candle Trend", value: "3 of 3 green", bullish: true });
  } else if (bearishCandles === 3) {
    score -= 0.15;
    factors.push({ label: "Candle Trend", value: "3 of 3 red", bullish: false });
  } else if (bullishCandles === 2) {
    score += 0.07;
    factors.push({ label: "Candle Trend", value: "2 of 3 green", bullish: true });
  } else if (bearishCandles === 2) {
    score -= 0.07;
    factors.push({ label: "Candle Trend", value: "2 of 3 red", bullish: false });
  }

  if (bodyRatio > 0.6) {
    if (candleBody > 0) {
      score += 0.1;
      factors.push({ label: "Candle Body", value: `Strong bullish (${(bodyRatio * 100).toFixed(0)}%)`, bullish: true });
    } else {
      score -= 0.1;
      factors.push({ label: "Candle Body", value: `Strong bearish (${(bodyRatio * 100).toFixed(0)}%)`, bullish: false });
    }
  }

  const confidence = Math.min(Math.abs(score) * 100, 95);
  const direction = score > 0.2 ? "UP" : score < -0.2 ? "DOWN" : "NEUTRAL";
  const edgeScore = Math.round(confidence);

  return { direction, confidence, edgeScore, factors, rsi, ema5, ema20, momentum, volumeRatio };
}

function resolveSignals(history: SignalRecord[], candles: Candle[], now: number): SignalRecord[] {
  if (candles.length === 0) return history;
  return history.map((rec) => {
    if (rec.outcome !== null) return rec;
    const age = now - rec.ts;
    if (age < RESOLVE_AFTER_MS) return rec;

    const exitTs = rec.ts + RESOLVE_AFTER_MS;
    const exitCandle = candles.find((c) => c.time >= exitTs) ?? candles[candles.length - 1];
    const exitPrice = exitCandle.close;
    const priceDelta = exitPrice - rec.entryPrice;
    const deltaPct = (priceDelta / rec.entryPrice) * 100;

    let outcome: "WIN" | "LOSS" | "PUSH";
    if (Math.abs(deltaPct) < 0.005) {
      outcome = "PUSH";
    } else if (rec.direction === "UP") {
      outcome = priceDelta > 0 ? "WIN" : "LOSS";
    } else {
      outcome = priceDelta < 0 ? "WIN" : "LOSS";
    }

    return { ...rec, exitPrice, exitTs: exitCandle.time, outcome, priceDelta };
  });
}

function computeWinRate(history: SignalRecord[]): WinRateStats {
  const completed = history.filter((r) => r.outcome !== null);
  const wins = completed.filter((r) => r.outcome === "WIN").length;
  const losses = completed.filter((r) => r.outcome === "LOSS").length;
  const pushes = completed.filter((r) => r.outcome === "PUSH").length;
  const pending = history.filter((r) => r.outcome === null).length;
  const winRate = wins + losses > 0 ? (wins / (wins + losses)) * 100 : 0;

  const highEdge = completed.filter((r) => r.edgeScore >= 60);
  const highEdgeWins = highEdge.filter((r) => r.outcome === "WIN").length;
  const highEdgeLosses = highEdge.filter((r) => r.outcome === "LOSS").length;
  const highEdgeWinRate =
    highEdgeWins + highEdgeLosses > 0 ? (highEdgeWins / (highEdgeWins + highEdgeLosses)) * 100 : 0;

  return {
    total: completed.length,
    wins,
    losses,
    pushes,
    pending,
    winRate,
    highEdgeWinRate,
    highEdgeTotal: highEdge.length,
  };
}

export function usePolymarketBTC() {
  const [candles, setCandles] = useState<Candle[]>([]);
  const [stats, setStats] = useState<BtcStats | null>(null);
  const [signal, setSignal] = useState<TechnicalSignal>({
    direction: "NEUTRAL",
    confidence: 0,
    edgeScore: 0,
    factors: [{ label: "Status", value: "Loading...", bullish: null }],
    rsi: 50,
    ema5: 0,
    ema20: 0,
    momentum: 0,
    volumeRatio: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [signalHistory, setSignalHistory] = useState<SignalRecord[]>(() => loadHistory());
  const [winRateStats, setWinRateStats] = useState<WinRateStats>(() => computeWinRate(loadHistory()));

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const candlesRef = useRef<Candle[]>([]);
  const historyRef = useRef<SignalRecord[]>(loadHistory());
  const lastSignalKeyRef = useRef<string>("");

  const updateHistory = (newHistory: SignalRecord[]) => {
    const limited = newHistory.slice(-MAX_HISTORY);
    historyRef.current = limited;
    saveHistory(limited);
    setSignalHistory(limited);
    setWinRateStats(computeWinRate(limited));
  };

  const fetchAll = async () => {
    try {
      const [candleRes, priceRes] = await Promise.all([
        fetch("/api/btc/candles"),
        fetch("/api/btc/price"),
      ]);

      let newCandles: Candle[] = candlesRef.current;

      if (candleRes.ok) {
        const raw: number[][] = await candleRes.json();
        newCandles = raw.map((r) => ({
          time: r[0] * 1000,
          low: r[1],
          high: r[2],
          open: r[3],
          close: r[4],
          volume: r[5],
        }));
        candlesRef.current = newCandles;
        setCandles(newCandles);
        setError(null);
      }

      const sig = computeSignal(newCandles);
      setSignal(sig);

      if (priceRes.ok) {
        const priceData: BtcStats = await priceRes.json();
        setStats(priceData);
      }

      const now = Date.now();

      // Resolve pending signals using candle data
      let history = resolveSignals(historyRef.current, newCandles, now);

      // Record new signal if it's actionable and different from the last one
      if (sig.direction !== "NEUTRAL" && sig.edgeScore >= MIN_EDGE_TO_RECORD) {
        const entryPrice = newCandles.length > 0 ? newCandles[newCandles.length - 1].close : 0;
        // Key: direction + edge bucket (changes every 5 points) to avoid duplicate spam
        const signalKey = `${sig.direction}_${Math.floor(sig.edgeScore / 5)}_${Math.floor(now / (5 * 60 * 1000))}`;
        if (signalKey !== lastSignalKeyRef.current && entryPrice > 0) {
          lastSignalKeyRef.current = signalKey;
          const rec: SignalRecord = {
            id: `${now}`,
            ts: now,
            direction: sig.direction,
            edgeScore: sig.edgeScore,
            entryPrice,
            exitPrice: null,
            exitTs: null,
            outcome: null,
            priceDelta: null,
          };
          history = [...history, rec];
        }
      }

      updateHistory(history);
      setLastUpdated(new Date());
      setLoading(false);
    } catch (err) {
      setError("Unable to reach data API. Retrying...");
      setLoading(false);
    }
  };

  const clearHistory = () => {
    updateHistory([]);
    lastSignalKeyRef.current = "";
  };

  useEffect(() => {
    fetchAll();
    intervalRef.current = setInterval(fetchAll, 30000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return {
    candles,
    stats,
    signal,
    loading,
    error,
    lastUpdated,
    signalHistory,
    winRateStats,
    clearHistory,
    refresh: fetchAll,
  };
}
