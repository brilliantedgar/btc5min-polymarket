import { useState, useEffect } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  Clock,
  Target,
  BarChart2,
  Zap,
  AlertCircle,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Bitcoin,
} from "lucide-react";
import { usePolymarketBTC, RecentResult, MarketSignal } from "@/hooks/usePolymarket";

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
function formatMini(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function formatUSD(n: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
}

function PriceBar({ upPrice, downPrice }: { upPrice: number; downPrice: number }) {
  const upPct = Math.round(upPrice * 100);
  const downPct = Math.round(downPrice * 100);
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm font-mono">
        <span className="text-emerald-400 font-semibold">UP {upPct}¢</span>
        <span className="text-red-400 font-semibold">DOWN {downPct}¢</span>
      </div>
      <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
        <div className="bg-emerald-500 transition-all duration-700 rounded-l-full" style={{ width: `${upPct}%` }} />
        <div className="bg-red-500 transition-all duration-700 rounded-r-full" style={{ width: `${downPct}%` }} />
      </div>
    </div>
  );
}

function SignalBadge({ signal }: { signal: MarketSignal }) {
  if (signal.direction === "UP") {
    return (
      <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-4 py-3">
        <TrendingUp className="w-6 h-6 text-emerald-400 shrink-0" />
        <div>
          <div className="text-emerald-400 font-bold text-xl leading-none">BET UP</div>
          <div className="text-emerald-300/70 text-xs mt-0.5">{signal.confidence.toFixed(0)}% confidence</div>
        </div>
      </div>
    );
  }
  if (signal.direction === "DOWN") {
    return (
      <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
        <TrendingDown className="w-6 h-6 text-red-400 shrink-0" />
        <div>
          <div className="text-red-400 font-bold text-xl leading-none">BET DOWN</div>
          <div className="text-red-300/70 text-xs mt-0.5">{signal.confidence.toFixed(0)}% confidence</div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl px-4 py-3">
      <Minus className="w-6 h-6 text-yellow-400 shrink-0" />
      <div>
        <div className="text-yellow-400 font-bold text-xl leading-none">WAIT</div>
        <div className="text-yellow-300/70 text-xs mt-0.5">Edge too low — skip this round</div>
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
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Edge Score</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium" style={{ color }}>{label}</span>
          <span className="font-mono font-bold text-base" style={{ color }}>{score}/100</span>
        </div>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function ResultBadge({ result }: { result: RecentResult }) {
  return (
    <div
      data-testid="item-recent-result"
      className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
        result.won ? "border-emerald-500/20 bg-emerald-500/5" : "border-red-500/20 bg-red-500/5"
      }`}
    >
      <div className="flex items-center gap-2">
        {result.direction === "UP" ? (
          <ChevronUp className="w-4 h-4 text-emerald-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-red-400" />
        )}
        <span className="text-xs font-mono text-muted-foreground">{formatMini(result.timestamp)}</span>
        <span className="text-xs text-muted-foreground">{result.direction}</span>
      </div>
      <span className={`text-xs font-bold ${result.won ? "text-emerald-400" : "text-red-400"}`}>
        {result.won ? "WIN" : "LOSS"}
      </span>
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-card border border-border rounded-lg p-3 shadow-xl text-xs font-mono">
        <p className="text-muted-foreground mb-1">{formatTime(label)}</p>
        <p className="text-emerald-400">UP: {(payload[0]?.value * 100).toFixed(1)}¢</p>
        <p className="text-red-400">DOWN: {(payload[1]?.value * 100).toFixed(1)}¢</p>
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const {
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
    refresh,
  } = usePolymarketBTC();

  const [nextRefresh, setNextRefresh] = useState(15);

  useEffect(() => {
    const t = setInterval(() => {
      setNextRefresh((n) => (n <= 1 ? 15 : n - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lastUpdated]);

  useEffect(() => {
    setNextRefresh(15);
  }, [lastUpdated]);

  const latestPrice = priceHistory.length > 0 ? priceHistory[priceHistory.length - 1] : null;
  const prevPrice = priceHistory.length > 1 ? priceHistory[priceHistory.length - 2] : null;
  const upDelta = latestPrice && prevPrice ? latestPrice.upPrice - prevPrice.upPrice : 0;

  const wins = recentResults.filter((r) => r.won).length;
  const winRate = recentResults.length > 0 ? Math.round((wins / recentResults.length) * 100) : 0;

  const chartData = priceHistory.map((p) => ({
    time: p.timestamp,
    up: p.upPrice,
    down: p.downPrice,
  }));

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/30 flex items-center justify-center">
              <BarChart2 className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-none">BTC Polymarket Analyzer</h1>
              <p className="text-xs text-muted-foreground mt-0.5">5-Minute Up/Down Signal Tracker</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {btcData.price && (
              <div className="hidden sm:flex items-center gap-2 bg-secondary/60 border border-border rounded-lg px-3 py-1.5">
                <Bitcoin className="w-3.5 h-3.5 text-yellow-400" />
                <span className="font-mono text-sm font-semibold" data-testid="text-btc-price">
                  {formatUSD(btcData.price)}
                </span>
                {btcData.change24h != null && (
                  <span className={`text-xs font-mono ${btcData.change24h >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {btcData.change24h >= 0 ? "+" : ""}{btcData.change24h.toFixed(2)}%
                  </span>
                )}
              </div>
            )}
            {lastUpdated && (
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                <span>Refreshes in {nextRefresh}s</span>
              </div>
            )}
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
              Open Polymarket
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        {/* Market tabs */}
        {markets.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {markets.slice(0, 5).map((m) => (
              <button
                key={m.id}
                data-testid={`button-market-${m.id}`}
                onClick={() => setActiveMarket(m)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors max-w-xs truncate ${
                  activeMarket?.id === m.id
                    ? "bg-primary/20 border-primary/40 text-primary"
                    : "bg-secondary border-border text-muted-foreground hover:border-primary/30"
                }`}
              >
                {m.question || m.groupItemTitle || "BTC Market"}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center h-64">
            <div className="text-center space-y-3">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-muted-foreground">Connecting to Polymarket...</p>
            </div>
          </div>
        )}

        {error && !loading && (
          <div
            data-testid="banner-notice"
            className={`border rounded-xl p-4 flex items-start gap-3 ${
              isSimulated
                ? "bg-yellow-500/10 border-yellow-500/30"
                : "bg-red-500/10 border-red-500/30"
            }`}
          >
            <AlertCircle
              className={`w-5 h-5 shrink-0 mt-0.5 ${isSimulated ? "text-yellow-400" : "text-red-400"}`}
            />
            <div>
              <p className={`text-sm font-semibold ${isSimulated ? "text-yellow-400" : "text-red-400"}`}>
                {isSimulated ? "Simulated Mode — No active 5-min markets found" : "Connection error"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {isSimulated
                  ? "Bitcoin Up/Down 5-minute markets on Polymarket are rolling — they open and close every 5 minutes. Check back or open Polymarket to see if one is live right now. The signals and analysis below use simulated data."
                  : "Unable to reach Polymarket's API. Using simulated data for demonstration."}
              </p>
            </div>
          </div>
        )}

        {!loading && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* LEFT COLUMN */}
            <div className="space-y-4">
              {/* Signal card */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Signal</h2>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs text-muted-foreground">{isSimulated ? "Simulated" : "Live"}</span>
                  </div>
                </div>

                <SignalBadge signal={signal} />

                <EdgeMeter score={signal.edgeScore} />

                {/* Factors */}
                {signal.factors.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Contributing Factors</p>
                    {signal.factors.slice(0, 4).map((f, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <div className="w-1 h-1 rounded-full bg-muted-foreground shrink-0" />
                        {f}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Current prices */}
              {latestPrice && (
                <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Market Prices</h2>
                  <PriceBar upPrice={latestPrice.upPrice} downPrice={latestPrice.downPrice} />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-3 text-center">
                      <div
                        className="text-2xl font-mono font-bold text-emerald-400"
                        data-testid="text-up-price"
                      >
                        {(latestPrice.upPrice * 100).toFixed(1)}¢
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">UP price</div>
                      {upDelta !== 0 && (
                        <div className={`text-xs font-mono mt-1 ${upDelta > 0 ? "text-emerald-400" : "text-red-400"}`}>
                          {upDelta > 0 ? "+" : ""}{(upDelta * 100).toFixed(1)}¢
                        </div>
                      )}
                    </div>
                    <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 text-center">
                      <div
                        className="text-2xl font-mono font-bold text-red-400"
                        data-testid="text-down-price"
                      >
                        {(latestPrice.downPrice * 100).toFixed(1)}¢
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">DOWN price</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border pt-3">
                    <span>Implied spread</span>
                    <span className="font-mono">
                      {Math.max(0, (1 - latestPrice.upPrice - latestPrice.downPrice) * 100).toFixed(1)}¢
                    </span>
                  </div>
                </div>
              )}

              {/* Session stats */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Session Stats</h2>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <div data-testid="stat-win-rate">
                    <div
                      className={`text-2xl font-mono font-bold ${
                        winRate >= 55 ? "text-emerald-400" : winRate >= 45 ? "text-yellow-400" : "text-red-400"
                      }`}
                    >
                      {winRate}%
                    </div>
                    <div className="text-xs text-muted-foreground">Win Rate</div>
                  </div>
                  <div>
                    <div className="text-2xl font-mono font-bold text-foreground">{recentResults.length}</div>
                    <div className="text-xs text-muted-foreground">Rounds</div>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-xs text-muted-foreground bg-secondary/40 rounded-lg px-3 py-2 border border-border">
                  <AlertCircle className="w-3 h-3 text-muted-foreground shrink-0 mt-0.5" />
                  <span>Simulated for demonstration — track actual bets on Polymarket</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (spanning 2) */}
            <div className="lg:col-span-2 space-y-4">
              {/* Price chart */}
              <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Price History — last {priceHistory.length} ticks
                  </h2>
                  <div className="flex items-center gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-0.5 bg-emerald-400 rounded" />
                      <span className="text-muted-foreground">UP</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-3 h-0.5 bg-red-400 rounded" />
                      <span className="text-muted-foreground">DOWN</span>
                    </div>
                  </div>
                </div>

                {chartData.length > 1 ? (
                  <div data-testid="chart-price-history" className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(217 33% 14%)" />
                        <XAxis
                          dataKey="time"
                          tickFormatter={formatMini}
                          tick={{ fill: "hsl(215 20% 50%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 1]}
                          tickFormatter={(v) => `${Math.round(v * 100)}¢`}
                          tick={{ fill: "hsl(215 20% 50%)", fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <ReferenceLine y={0.5} stroke="hsl(215 20% 35%)" strokeDasharray="4 4" />
                        <Line
                          type="monotone"
                          dataKey="up"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, fill: "#10b981" }}
                        />
                        <Line
                          type="monotone"
                          dataKey="down"
                          stroke="#ef4444"
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 4, fill: "#ef4444" }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                    Collecting price data — auto-refreshes every 15 seconds
                  </div>
                )}
              </div>

              {/* Bottom 2-col row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Strategy guide */}
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    <h2 className="text-sm font-semibold">How to Use</h2>
                  </div>
                  <div className="space-y-3 text-xs text-muted-foreground">
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">1</div>
                      <p>Wait for a clear <span className="text-foreground font-medium">BET UP</span> or <span className="text-foreground font-medium">BET DOWN</span> signal — never bet during WAIT.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">2</div>
                      <p>Only act when <span className="text-foreground font-medium">Edge Score ≥ 60</span>. Below that, the market is too noisy.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">3</div>
                      <p>Click <span className="text-foreground font-medium">Open Polymarket</span> and manually place your bet on the current 5-minute round.</p>
                    </div>
                    <div className="flex gap-3">
                      <div className="w-5 h-5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">4</div>
                      <p>Prices auto-update every <span className="text-foreground font-medium">15 seconds</span>.</p>
                    </div>
                    <div className="flex gap-2 bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-2 mt-1">
                      <AlertCircle className="w-3 h-3 text-yellow-500 shrink-0 mt-0.5" />
                      <span className="text-yellow-400/80">Never bet more than you can afford to lose. Prediction markets are inherently risky.</span>
                    </div>
                  </div>
                </div>

                {/* Recent results */}
                <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-400" />
                    <h2 className="text-sm font-semibold">Recent Results</h2>
                    <span className="text-xs text-muted-foreground ml-auto">{isSimulated ? "simulated" : "tracked"}</span>
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1" data-testid="list-recent-results">
                    {recentResults
                      .slice(-10)
                      .reverse()
                      .map((r, i) => (
                        <ResultBadge key={i} result={r} />
                      ))}
                  </div>
                </div>
              </div>

              {/* Active market info */}
              {activeMarket && (
                <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Active Market</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <div className="text-xs text-muted-foreground">Volume</div>
                      <div className="font-mono font-semibold text-sm" data-testid="text-volume">
                        ${((activeMarket.volumeNum || activeMarket.volume || 0) / 1000).toFixed(1)}k
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Liquidity</div>
                      <div className="font-mono font-semibold text-sm" data-testid="text-liquidity">
                        ${((activeMarket.liquidityNum || activeMarket.liquidity || 0) / 1000).toFixed(1)}k
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Status</div>
                      <div className={`font-semibold text-sm ${activeMarket.active ? "text-emerald-400" : "text-red-400"}`}>
                        {activeMarket.active ? "Active" : "Closed"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Min Size</div>
                      <div className="font-mono font-semibold text-sm">${activeMarket.orderMinSize || "—"}</div>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground border-t border-border pt-3 truncate">
                    {activeMarket.question || activeMarket.groupItemTitle}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
