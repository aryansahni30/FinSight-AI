export default function QuoteBar({ quote, overview }) {
  if (!quote) return null

  const change  = parseFloat(quote.change) || 0
  const isUp    = change >= 0
  const fmt     = v => isNaN(parseFloat(v)) ? '—' : parseFloat(v).toFixed(2)
  const fmtBig  = v => {
    const n = parseFloat(v)
    if (isNaN(n)) return '—'
    if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T'
    if (n >= 1e9)  return (n / 1e9).toFixed(2) + 'B'
    if (n >= 1e6)  return (n / 1e6).toFixed(2) + 'M'
    return n.toLocaleString()
  }
  const fmtVol  = v => { const n = parseInt(v, 10); return isNaN(n) ? '—' : n >= 1e6 ? (n/1e6).toFixed(2)+'M' : n.toLocaleString() }

  const dayRange = quote.low && quote.high
    ? ((parseFloat(quote.price) - parseFloat(quote.low)) / (parseFloat(quote.high) - parseFloat(quote.low)) * 100)
    : null

  return (
    <div className="slide-up glass rounded-2xl p-5 mb-5 border border-white/80"
         style={{ boxShadow: '0 4px 24px rgba(99,102,241,0.08)' }}>

      <div className="flex flex-wrap items-start gap-5">

        {/* ── Price block ── */}
        <div className="flex-shrink-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">
            {overview?.name || quote.symbol || 'Stock'}
          </p>
          <div className="flex items-baseline gap-2.5">
            <span className="num text-4xl font-bold text-slate-900">${fmt(quote.price)}</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold num ${
              isUp
                ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-rose-100 text-rose-700 ring-1 ring-rose-200'
            }`}>
              {isUp ? '▲' : '▼'} {Math.abs(change).toFixed(2)}
              <span className="font-medium opacity-75">{quote.change_percent}</span>
            </span>
          </div>

          {/* Day range bar */}
          {dayRange !== null && (
            <div className="mt-2.5 w-48">
              <div className="flex justify-between text-[9px] text-slate-400 font-mono mb-1">
                <span>L ${fmt(quote.low)}</span>
                <span>H ${fmt(quote.high)}</span>
              </div>
              <div className="h-1 bg-slate-100 rounded-full relative overflow-hidden">
                <div className="h-full bg-gradient-to-r from-rose-300 to-emerald-400 rounded-full" />
                <div className="absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-white border-2 border-indigo-500 rounded-full shadow-sm transition-all duration-500"
                     style={{ left: `calc(${Math.min(Math.max(dayRange, 2), 98)}% - 4px)` }} />
              </div>
              <p className="text-[9px] text-slate-400 text-center mt-1 font-medium">Day Range</p>
            </div>
          )}
        </div>

        {/* ── OHLV stats grid ── */}
        <div className="flex-1 min-w-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: 'Open',   value: `$${fmt(quote.open)}`,  color: 'text-slate-800' },
              { label: 'High',   value: `$${fmt(quote.high)}`,  color: 'text-emerald-700' },
              { label: 'Low',    value: `$${fmt(quote.low)}`,   color: 'text-rose-600' },
              { label: 'Volume', value: fmtVol(quote.volume),   color: 'text-slate-800' },
            ].map(({ label, value, color }) => (
              <div key={label} className="metric-card">
                <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">{label}</p>
                <p className={`num text-sm font-bold ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Overview metrics */}
          {overview && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
              {[
                { label: 'Market Cap', value: fmtBig(overview.market_cap), show: overview.market_cap && overview.market_cap !== 'Data unavailable' },
                { label: 'P/E Ratio',  value: overview.pe_ratio,           show: overview.pe_ratio  && overview.pe_ratio  !== 'Data unavailable' },
                { label: '52W High',   value: `$${fmt(overview['52_week_high'])}`, show: overview['52_week_high'] && overview['52_week_high'] !== 'Data unavailable' },
                { label: '52W Low',    value: `$${fmt(overview['52_week_low'])}`,  show: overview['52_week_low']  && overview['52_week_low']  !== 'Data unavailable' },
              ].filter(m => m.show).map(({ label, value }) => (
                <div key={label} className="metric-card">
                  <p className="text-[9px] uppercase tracking-wider text-slate-400 font-semibold mb-1">{label}</p>
                  <p className="num text-sm font-bold text-indigo-700">{value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ── Sector badge ── */}
        {overview?.sector && !['N/A','Data unavailable'].includes(overview.sector) && (
          <div className="flex-shrink-0 self-start">
            <span className="inline-flex items-center gap-1.5 text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-3 py-1.5 rounded-full font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block" />
              {overview.sector}
            </span>
            {overview?.exchange && (
              <p className="text-[10px] text-slate-400 text-center mt-1.5 font-medium">{overview.exchange}</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
