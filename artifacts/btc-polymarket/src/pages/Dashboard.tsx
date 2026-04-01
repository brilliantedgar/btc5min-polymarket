import { useState, useEffect } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  Clock,
  Target,
  BarChart2,
  AlertCircle,
  ExternalLink,
  Bitcoin,
  Activity,
  Zap,
  Trophy,
  Trash2,
  CheckCircle2,
  XCircle,
  Timer,
} from "lucide-react";
import { usePolymarketBTC, TechnicalSignal, Candle, SignalRecord, WinRateStats } from "@/hooks/usePolymarket";

function fmt(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}
function fmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function SignalCard({ signal }: { signal: TechnicalSignal }) {
  if (signal.direction === "UP") {
    return (
      <div className="flex items-center gap-4 bg-emerald-500/10 border-2 border-emerald-500/40 rounded-2xl px-5 py-4">
        <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
          <TrendingUp className="w-7 h-7 text-emerald-400" />
        </div>
        <div>
          <div className="text-emerald-400 font-black text-2xl leading-none tracking-tight">BET UP</div>
          <div className="text-emerald-300/70 text-sm mt-1">{signal.confidence.toFixed(0)}% confidence</div>
        </div>
      </div>
    );
  }
  if (signal.direction === "DOWN") {
    return (
      <div className="flex items-center gap-4 bg-red-500/10 border-2 border-red-500/40 rounded-2xl px-5 py-4">
        <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center shrink-0">
          <TrendingDown className="w-7 h-7 text-red-400" />
        </div>
        <div>
          <div className="text-red-400 font-black text-2xl leading-none tracking-tight">BET DOWN</div>
          <div className="text-red-300/70 text-sm mt-1">{signal.confidence.toFixed(0)}% confidence</div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-4 bg-yellow-500/10 border-2 border-yellow-500/30 rounded-2xl px-5 py-4">
      <div className="w-12 h-12 rounded-xl bg-yellow-500/20 flex items-center justify-center shrink-0">
        <Minus className="w-7 h-7 text-yellow-400" />
      </div>
      <div>
        <div className="text-yellow-400 font-black text-2xl leading-none tracking-tight">WAIT</div>
        <div className="text-yellow-300/70 text-sm mt-1">Edge too low — skip this round</div>
      </div>
    </div>
  );
}

function EdgeMeter({ score }: { score: number }) {
  const color = score >= 60 ? "#10b981" : score >= 35 ? "#f59e0b" : "#ef4444";
  const label = score >= 60 ? "High Edge" : score >= 35 ? "Medium Edge" : "Low Edge";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Edge Score</span>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color }}>{label}</span>
          <span className="font-mono font-black text-xl" style={{ color }} data-testid="text-edge-score">
            {score}
          </span>
          <span className="text-xs text-muted-foreground">/100</span>
        </div>
      </div>
      <div className="h-3 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function FactorRow({ label, value, bullish }: { label: string; value: string; bullish: boolean | null }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
      <span className="text-xs text-muted-foreground font-medium">{label}</span>
      <span
        className={`text-xs font-mono font-semibold ${
          bullish === true ? "text-emerald-400" : bullish === false ? "text-red-400" : "text-muted-foreground"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function RSIGauge({ rsi }: { rsi: number }) {
  const color = rsi > 70 ? "#ef4444" : rsi > 55 ? "#10b981" : rsi < 30 ? "#10b981" : rsi < 45 ? "#ef4444" : "#f59e0b";
  const label = rsi > 70 ? "Overbought" : rsi > 55 ? "Bullish" : rsi < 30 ? "Oversold" : rsi < 45 ? "Bearish" : "Neutral";
  return (
    <div className="text-center space-y-1">
      <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">RSI(14)</div>
      <div className="text-2xl font-mono font-black" style={{ color }} data-testid="text-rsi">
        {rsi.toFixed(1)}
      </div>
      <div className="text-xs" style={{ color }}>{label}</div>
    </div>
  );
}

function WinRatePanel({
  stats,
  history,
  onClear,
}: {
  stats: WinRateStats;
  history: SignalRecord[];
  onClear: () => void;
}) {
  const rateColor =
    stats.winRate >= 60 ? "#10b981" : stats.winRate >= 45 ? "#f59e0b" : stats.total === 0 ? "hsl(215 20% 50%)" : "#ef4444";

  const recent = history.filter((r) => r.direction !== undefined).slice(-20).reverse();

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-yellow-400" />
          <h2 className="text-sm font-semibold">Signal Win Rate</h2>
        </div>
        {history.length > 0 && (
          <button
            onClick={onClear}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-red-400 transition-colors"
            title="Clear history"
          >
            <Trash2 className="w-3 h-3" />
            Clear
          </button>
        )}
      </div>

      {/* Big win rate */}
      <div className="flex items-end gap-4">
        <div>
          <div className="text-4xl font-mono font-black" style={{ color: rateColor }} data-testid="text-win-rate">
            {stats.total === 0 ? "—" : `${stats.winRate.toFixed(0)}%`}
          </div>
          <div className="text-xs text-muted-foreground mt-1">Overall win rate</div>
        </div>
        {stats.highEdgeTotal > 0 && (
          <div className="pb-1">
            <div className="text-xl font-mono font-bold text-emerald-400">
              {stats.highEdgeWinRate.toFixed(0)}%
            </div>
            <div className="text-xs text-muted-foreground">Edge ≥ 60 ({stats.highEdgeTotal})</div>
          </div>
        )}
      </div>

      {/* Counts */}
      <div className="grid grid-cols-4 gap-2 text-center text-xs">
        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg py-2">
          <div className="text-emerald-400 font-mono font-bold text-base">{stats.wins}</div>
          <div className="text-muted-foreground mt-0.5">Wins</div>
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg py-2">
          <div className="text-red-400 font-mono font-bold text-base">{stats.losses}</div>
          <div className="text-muted-foreground mt-0.5">Losses</div>
        </div>
        <div className="bg-secondary/60 border border-border rounded-lg py-2">
          <div className="font-mono font-bold text-base text-muted-foreground">{stats.pushes}</div>
          <div className="text-muted-foreground mt-0.5">Pushes</div>
        </div>
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg py-2">
          <div className="text-yellow-400 font-mono font-bold text-base">{stats.pending}</div>
          <div className="text-muted-foreground mt-0.5">Pending</div>
        </div>
      </div>

      {/* Recent signals */}
      {recent.length > 0 ? (
        <div className="space-y-1.5">
          <div className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Recent Signals</div>
          <div className="space-y-1 max-h-52 overflow-y-auto pr-1">
            {recent.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-secondary/30 border border-border/50"
              >
                <div className="flex items-center gap-2">
                  {rec.outcome === "WIN" ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : rec.outcome === "LOSS" ? (
                    <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  ) : rec.outcome === "PUSH" ? (
                    <Minus className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  ) : (
                    <Timer className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                  )}
                  <span
                    className={`text-xs font-mono font-bold ${
                      rec.direction === "UP" ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {rec.direction}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(rec.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  <span className="text-xs bg-secondary rounded px-1 font-mono text-muted-foreground">
                    E{rec.edgeScore}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-muted-foreground">${rec.entryPrice.toFixed(0)}</span>
                  {rec.priceDelta !== null && (
                    <span className={rec.priceDelta > 0 ? "text-emerald-400" : "text-red-400"}>
                      {rec.priceDelta > 0 ? "+" : ""}${Math.abs(rec.priceDelta).toFixed(0)}
                    </span>
                  )}
                  {rec.outcome && (
                    <span
                      className={`font-bold ${
                        rec.outcome === "WIN"
                          ? "text-emerald-400"
                          : rec.outcome === "LOSS"
                          ? "text-red-400"
                          : "text-muted-foreground"
                      }`}
                    >
                      {rec.outcome}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground bg-secondary/30 border border-border rounded-lg px-3 py-4 text-center">
          No signals recorded yet. Signals are logged when Edge Score ≥ 35 and a direction is detected. Results resolve after 5 minutes.
        </div>
      )}
    </div>
  );
}

function buildChartData(candles: Candle[]) {
  return candles.slice(-30).map((c) => ({
    time: c.time,
    close: c.close,
    high: c.high,
    low: c.low,
    open: c.open,
    volume: c.volume,
    bullish: c.close >= c.open,
  }));
}

const PriceTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const d = payload[0]?.payload;
    if (!d) return null;
    const change = d.close - d.open;
    return (
      <div className="bg-card border border-border rounded-lg p-3 text-xs font-mono shadow-xl space-y-1">
        <p className="text-muted-foreground">{fmtTime(d.time)}</p>
        <p className="font-bold">{fmt(d.close)}</p>
        <p className={change >= 0 ? "text-emerald-400" : "text-red-400"}>
          {change >= 0 ? "+" : ""}{fmt(change)} vs open
        </p>
        <p className="text-muted-foreground">H: {fmt(d.high)} L: {fmt(d.low)}</p>
      </div>
    );
  }
  return null;
};

const ROUND_SECS = 300; // 5 minutes

function usePolyCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      const roundMs = ROUND_SECS * 1000;
      const roundEnd = (Math.floor(now / roundMs) + 1) * roundMs;
      setSecondsLeft(Math.ceil((roundEnd - now) / 1000));
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);
  return secondsLeft;
}

function CountdownRing({
  secondsLeft,
  size = 72,
  strokeWidth = 5,
  showLabel = true,
}: {
  secondsLeft: number;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
}) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const progress = Math.max(0, Math.min(1, secondsLeft / ROUND_SECS));
  const offset = circ * (1 - progress);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeStr = `${mins}:${String(secs).padStart(2, "0")}`;

  const color =
    secondsLeft > 120 ? "#10b981" : secondsLeft > 60 ? "#f59e0b" : "#ef4444";
  const glowColor =
    secondsLeft > 120 ? "rgba(16,185,129,0.35)" : secondsLeft > 60 ? "rgba(245,158,11,0.35)" : "rgba(239,68,68,0.45)";

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)", overflow: "visible" }}>
          {/* Track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="hsl(217 33% 17%)"
            strokeWidth={strokeWidth}
          />
          {/* Progress arc */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{
              transition: "stroke-dashoffset 0.5s linear, stroke 0.5s ease",
              filter: `drop-shadow(0 0 6px ${glowColor})`,
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
          <span
            className="font-mono font-black leading-none tabular-nums"
            style={{ fontSize: size * 0.22, color }}
            data-testid="text-countdown"
          >
            {timeStr}
          </span>
          {showLabel && (
            <span className="text-muted-foreground leading-none" style={{ fontSize: size * 0.13 }}>
              left
            </span>
          )}
        </div>
      </div>
      {showLabel && (
        <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Round</span>
      )}
    </div>
  );
}

function HeaderCountdown({ secondsLeft }: { secondsLeft: number }) {
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeStr = `${mins}:${String(secs).padStart(2, "0")}`;
  const color = secondsLeft > 120 ? "text-emerald-400" : secondsLeft > 60 ? "text-yellow-400" : "text-red-400";
  const borderColor = secondsLeft > 120 ? "border-emerald-500/30 bg-emerald-500/10" : secondsLeft > 60 ? "border-yellow-500/30 bg-yellow-500/10" : "border-red-500/40 bg-red-500/10";

  return (
    <div className={`flex items-center gap-2 border rounded-lg px-3 py-1.5 ${borderColor}`}>
      <Timer className={`w-3.5 h-3.5 shrink-0 ${color}`} />
      <span className={`font-mono font-black text-sm tabular-nums ${color}`} data-testid="text-countdown-header">
        {timeStr}
      </span>
      <span className="text-xs text-muted-foreground hidden sm:inline">round</span>
    </div>
  );
}

export default function Dashboard() {
  const { candles, stats, signal, loading, error, lastUpdated, signalHistory, winRateStats, clearHistory, refresh } = usePolymarketBTC();

  const secondsLeft = usePolyCountdown();

  const [nextRefresh, setNextRefresh] = useState(30);

  useEffect(() => {
    const t = setInterval(() => setNextRefresh((n) => (n <= 1 ? 30 : n - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setNextRefresh(30);
  }, [lastUpdated]);

  const chartData = buildChartData(candles);
  const latestCandle = candles[candles.length - 1] ?? null;
  const prevCandle = candles[candles.length - 2] ?? null;
  const priceDelta = latestCandle && prevCandle ? latestCandle.close - prevCandle.close : 0;

  const priceRange = chartData.length > 0 
    ? { min: Math.min(...chartData.map(d => d.low)), max: Math.max(...chartData.map(d => d.high)) }
    : null;
  const yDomain = priceRange 
    ? [priceRange.min * 0.9998, priceRange.max * 1.0002]
    : ["auto", "auto"] as any;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-none">BTC Polymarket Analyzer</h1>
              <p className="text-xs text-muted-foreground mt-0.5">5-Min Up/Down Signal — Real BTC Price Data</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {stats && (
              <div className="flex items-center gap-2 bg-secondary/60 border border-border rounded-lg px-3 py-1.5">
                <Bitcoin className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                <span className="font-mono text-sm font-bold" data-testid="text-btc-price">
                  {fmt(stats.price)}
                </span>
                <span
                  className={`text-xs font-mono ${stats.change24h >= 0 ? "text-emerald-400" : "text-red-400"}`}
                  data-testid="text-btc-change"
                >
                  {stats.change24h >= 0 ? "+" : ""}{stats.change24h.toFixed(2)}%
                </span>
              </div>
            )}
            <HeaderCountdown secondsLeft={secondsLeft} />
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              <span>~{nextRefresh}s</span>
            </div>
            <button
              data-testid="button-refresh"
              onClick={refresh}
              className="flex items-center gap-1.5 text-xs bg-secondary hover:bg-accent border border-border rounded-lg px-3 py-1.5 transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </button>
            <a
              href="https://polymarket.com/markets/crypto/bitcoin"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-polymarket"
              className="flex items-center gap-1.5 text-xs bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary rounded-lg px-3 py-1.5 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              Bet on Polymarket
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-5 space-y-4">
        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-center gap-3" data-testid="banner-error">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center h-72">
            <div className="text-center space-y-3">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Fetching live BTC price data...</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* LEFT */}
            <div className="space-y-4">
              {/* Signal */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Signal</h2>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-muted-foreground">Live BTC Data</span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <SignalCard signal={signal} />
                  </div>
                  <CountdownRing secondsLeft={secondsLeft} size={80} strokeWidth={5} showLabel={true} />
                </div>
                <EdgeMeter score={signal.edgeScore} />

                <div className="text-xs text-muted-foreground bg-secondary/40 border border-border rounded-lg px-3 py-2">
                  When Edge Score ≥ 60, click "Bet on Polymarket" and place your bet on the current 5-minute round.
                </div>
              </div>

              {/* Live price */}
              {latestCandle && (
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Current Candle</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-secondary/40 rounded-xl p-3 text-center">
                      <div
                        className={`text-xl font-mono font-bold ${latestCandle.close >= latestCandle.open ? "text-emerald-400" : "text-red-400"}`}
                        data-testid="text-btc-close"
                      >
                        {fmt(latestCandle.close)}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">Close</div>
                      {priceDelta !== 0 && (
                        <div className={`text-xs font-mono mt-1 ${priceDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {priceDelta > 0 ? "+" : ""}{fmt(priceDelta)}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">High</span>
                        <span className="font-mono text-emerald-400">{fmt(latestCandle.high)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Low</span>
                        <span className="font-mono text-red-400">{fmt(latestCandle.low)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Open</span>
                        <span className="font-mono">{fmt(latestCandle.open)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Time</span>
                        <span className="font-mono">{fmtTime(latestCandle.time)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Technical indicators */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-semibold">Technical Indicators</h2>
                </div>
                <RSIGauge rsi={signal.rsi} />
                <div className="space-y-0.5">
                  {signal.factors.map((f, i) => (
                    <FactorRow key={i} label={f.label} value={f.value} bullish={f.bullish} />
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT (2 cols) */}
            <div className="lg:col-span-2 space-y-4">
              {/* Price chart */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    BTC/USD — 1-Minute Close Price (last 30)
                  </h2>
                  <span className="text-xs text-muted-foreground">Coinbase Exchange</span>
                </div>

                {chartData.length > 1 ? (
                  <div data-testid="chart-candles" className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(217 33% 13%)" vertical={false} />
                        <XAxis
                          dataKey="time"
                          tickFormatter={fmtTime}
                          tick={{ fill: "hsl(215 20% 50%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          interval={Math.floor(chartData.length / 5)}
                        />
                        <YAxis
                          domain={yDomain}
                          tickFormatter={(v) =>
                            `$${v >= 1000 ? (v / 1000).toFixed(1) + "k" : v.toFixed(0)}`
                          }
                          tick={{ fill: "hsl(215 20% 50%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                          width={55}
                        />
                        <Tooltip content={<PriceTooltip />} />
                        <Area
                          type="monotone"
                          dataKey="close"
                          stroke="#10b981"
                          strokeWidth={2}
                          fill="url(#priceGrad)"
                          dot={false}
                          activeDot={{ r: 4, fill: "#10b981" }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-56 flex items-center justify-center text-muted-foreground text-sm">
                    Loading price data...
                  </div>
                )}

                {/* Volume bars */}
                {chartData.length > 1 && (
                  <div className="h-14">
                    <div className="text-xs text-muted-foreground mb-1">Volume</div>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 0, right: 4, left: 0, bottom: 0 }}>
                        <Bar
                          dataKey="volume"
                          shape={(props: any) => {
                            const { x, y, width, height, payload } = props;
                            return (
                              <rect
                                x={x + 1}
                                y={y}
                                width={Math.max(width - 2, 1)}
                                height={height}
                                fill={payload.bullish ? "#10b98166" : "#ef444466"}
                                rx={1}
                              />
                            );
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Indicators bar */}
                <div className="flex flex-wrap gap-4 pt-2 border-t border-border text-xs">
                  <div>
                    <span className="text-muted-foreground">EMA 5: </span>
                    <span className="font-mono font-semibold" data-testid="text-ema5">{signal.ema5 > 0 ? fmt(signal.ema5) : "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">EMA 20: </span>
                    <span className="font-mono font-semibold" data-testid="text-ema20">{signal.ema20 > 0 ? fmt(signal.ema20) : "—"}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Momentum: </span>
                    <span className={`font-mono font-semibold ${signal.momentum > 0 ? "text-emerald-400" : signal.momentum < 0 ? "text-red-400" : ""}`}>
                      {signal.momentum >= 0 ? "+" : ""}{signal.momentum.toFixed(3)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">RSI: </span>
                    <span className="font-mono font-semibold">{signal.rsi.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Vol ratio: </span>
                    <span className="font-mono font-semibold">{signal.volumeRatio.toFixed(2)}x</span>
                  </div>
                </div>
              </div>

              {/* Bottom 3-col */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* How to use */}
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <h2 className="text-sm font-semibold">How to Use</h2>
                  </div>
                  <div className="space-y-3 text-xs text-muted-foreground">
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</div>
                      <p>Wait for a <span className="text-foreground font-semibold">BET UP</span> or <span className="text-foreground font-semibold">BET DOWN</span> signal — never bet on WAIT.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</div>
                      <p>Only bet when <span className="text-foreground font-semibold">Edge Score ≥ 60</span>. Below that, the market has no clear edge.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</div>
                      <p>Click <span className="text-foreground font-semibold">Bet on Polymarket</span> and place your bet on the current 5-minute BTC round before it closes.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">4</div>
                      <p>Data refreshes every <span className="text-foreground font-semibold">30 seconds</span> from Coinbase live prices.</p>
                    </div>
                    <div className="flex gap-2 bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2">
                      <AlertCircle className="w-3 h-3 text-yellow-500 shrink-0 mt-0.5" />
                      <span className="text-yellow-400/80">No signal is guaranteed. Never bet more than you can afford to lose.</span>
                    </div>
                  </div>
                </div>

                {/* Win Rate */}
                <WinRatePanel stats={winRateStats} history={signalHistory} onClear={clearHistory} />

                {/* 24h stats */}
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-400" />
                    <h2 className="text-sm font-semibold">BTC 24h Stats</h2>
                  </div>
                  {stats ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs py-1.5 border-b border-border/50">
                        <span className="text-muted-foreground">Current price</span>
                        <span className="font-mono font-bold">{fmt(stats.price)}</span>
                      </div>
                      <div className="flex justify-between text-xs py-1.5 border-b border-border/50">
                        <span className="text-muted-foreground">24h Open</span>
                        <span className="font-mono">{fmt(stats.open24h)}</span>
                      </div>
                      <div className="flex justify-between text-xs py-1.5 border-b border-border/50">
                        <span className="text-muted-foreground">24h High</span>
                        <span className="font-mono text-emerald-400">{fmt(stats.high24h)}</span>
                      </div>
                      <div className="flex justify-between text-xs py-1.5 border-b border-border/50">
                        <span className="text-muted-foreground">24h Low</span>
                        <span className="font-mono text-red-400">{fmt(stats.low24h)}</span>
                      </div>
                      <div className="flex justify-between text-xs py-1.5">
                        <span className="text-muted-foreground">24h Change</span>
                        <span className={`font-mono font-bold ${stats.change24h >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {stats.change24h >= 0 ? "+" : ""}{stats.change24h.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">Loading stats...</div>
                  )}
                  <div className="text-xs text-muted-foreground pt-1 border-t border-border">
                    Source: Coinbase Exchange (real-time)
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
