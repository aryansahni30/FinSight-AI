import { useState, useMemo } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, ResponsiveContainer, ReferenceLine,
} from 'recharts'

const PERIODS = [
  { label: '1M',  days: 21  },
  { label: '3M',  days: 63  },
  { label: '6M',  days: 126 },
  { label: '1Y',  days: 200 },
]

function fmt(v) { return parseFloat(v).toFixed(2) }

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  const isUp = d.close >= d.open
  return (
    <div className="glass rounded-xl px-3.5 py-2.5 shadow-lg border border-white/80 min-w-[160px]"
         style={{ boxShadow: '0 8px 24px rgba(99,102,241,0.15)' }}>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">{label}</p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span className="text-[11px] text-slate-500">Close</span>
          <span className={`num text-[11px] font-bold ${isUp ? 'text-emerald-600' : 'text-rose-600'}`}>${fmt(d.close)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[11px] text-slate-500">Open</span>
          <span className="num text-[11px] font-semibold text-slate-700">${fmt(d.open)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[11px] text-slate-500">High</span>
          <span className="num text-[11px] font-semibold text-emerald-600">${fmt(d.high)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-[11px] text-slate-500">Low</span>
          <span className="num text-[11px] font-semibold text-rose-500">${fmt(d.low)}</span>
        </div>
        {d.volume && d.volume !== 'Data unavailable' && (
          <div className="flex justify-between gap-4 pt-1 border-t border-slate-100">
            <span className="text-[11px] text-slate-500">Volume</span>
            <span className="num text-[11px] font-semibold text-slate-600">
              {parseInt(d.volume).toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

export default function PriceChart({ prices, symbol, sma50, sma200, quote }) {
  const [period, setPeriod] = useState('3M')

  const periodDays = PERIODS.find(p => p.label === period)?.days ?? 63

  const data = useMemo(() => {
    if (!prices?.length) return []
    const slice = prices.slice(-periodDays)
    return slice.map(d => ({
      date:   d.date,
      // recharts needs a label for the X axis
      label:  d.date.slice(5),   // "MM-DD"
      close:  parseFloat(d.close),
      open:   parseFloat(d.open),
      high:   parseFloat(d.high),
      low:    parseFloat(d.low),
      volume: d.volume,
    }))
  }, [prices, periodDays])

  const closes = data.map(d => d.close)
  const minClose = Math.min(...closes)
  const maxClose = Math.max(...closes)
  const padding   = (maxClose - minClose) * 0.08
  const yDomain  = [minClose - padding, maxClose + padding]

  if (!data.length) return null

  const firstClose = closes[0]
  const lastClose  = closes[closes.length - 1]
  const isUp       = lastClose >= firstClose
  const pctChange  = ((lastClose - firstClose) / firstClose * 100).toFixed(2)

  const strokeColor  = isUp ? '#10B981' : '#EF4444'
  const gradientId   = isUp ? 'greenGrad' : 'redGrad'
  const gradientTop  = isUp ? 'rgba(16,185,129,0.18)' : 'rgba(239,68,68,0.15)'

  // X-axis tick density: show ~6 labels
  const tickStep = Math.max(1, Math.floor(data.length / 6))
  const ticks = data
    .filter((_, i) => i % tickStep === 0 || i === data.length - 1)
    .map(d => d.label)

  return (
    <div className="glass rounded-2xl border border-white/80 overflow-hidden"
         style={{ boxShadow: '0 4px 24px rgba(99,102,241,0.08)' }}>

      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-3">
        <div className="flex items-center gap-3">
          <div>
            <p className="section-label mb-0.5">Price Chart</p>
            <div className="flex items-baseline gap-2">
              <span className="num text-xl font-bold text-slate-900">${fmt(lastClose)}</span>
              <span className={`num text-xs font-bold px-2 py-0.5 rounded-full ${
                isUp
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}>
                {isUp ? '▲' : '▼'} {Math.abs(pctChange)}% ({period})
              </span>
            </div>
          </div>
        </div>

        {/* Period tabs */}
        <div className="flex bg-slate-100/80 rounded-lg p-0.5 gap-0.5">
          {PERIODS.map(p => (
            <button
              key={p.label}
              onClick={() => setPeriod(p.label)}
              className={`px-3 py-1 rounded-md text-[11px] font-bold transition-all duration-150 ${
                period === p.label
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="px-2 pb-4">
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor={strokeColor} stopOpacity={0.18}/>
                <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01}/>
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(99,102,241,0.06)"
              vertical={false}
            />

            <XAxis
              dataKey="label"
              ticks={ticks}
              tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={false}
              tickLine={false}
              dy={6}
            />

            <YAxis
              domain={yDomain}
              tick={{ fontSize: 10, fill: '#94A3B8', fontFamily: 'JetBrains Mono, monospace' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={v => `$${v.toFixed(0)}`}
              width={52}
            />

            <Tooltip
              content={<CustomTooltip />}
              cursor={{ stroke: 'rgba(99,102,241,0.25)', strokeWidth: 1, strokeDasharray: '4 4' }}
            />

            {/* SMA-50 reference line */}
            {sma50 && sma50 >= yDomain[0] && sma50 <= yDomain[1] && (
              <ReferenceLine
                y={sma50}
                stroke="#6366F1"
                strokeDasharray="5 4"
                strokeWidth={1.2}
                label={{ value: `SMA50 $${sma50}`, position: 'insideTopRight', fontSize: 9, fill: '#6366F1', fontWeight: 700 }}
              />
            )}

            {/* SMA-200 reference line */}
            {sma200 && sma200 >= yDomain[0] && sma200 <= yDomain[1] && (
              <ReferenceLine
                y={sma200}
                stroke="#A78BFA"
                strokeDasharray="5 4"
                strokeWidth={1.2}
                label={{ value: `SMA200 $${sma200}`, position: 'insideBottomRight', fontSize: 9, fill: '#A78BFA', fontWeight: 700 }}
              />
            )}

            <Area
              type="monotone"
              dataKey="close"
              stroke={strokeColor}
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              dot={false}
              activeDot={{ r: 4, fill: strokeColor, stroke: 'white', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Volume bar strip */}
      {data.some(d => d.volume && d.volume !== 'Data unavailable') && (
        <div className="px-5 pb-4">
          <p className="section-label mb-2">Volume</p>
          <div className="flex items-end gap-px h-10">
            {data.map((d, i) => {
              const vol = parseInt(d.volume) || 0
              const maxVol = Math.max(...data.map(x => parseInt(x.volume) || 0))
              const h = maxVol ? (vol / maxVol) * 100 : 0
              const isUpDay = d.close >= d.open
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm"
                  style={{
                    height: `${h}%`,
                    background: isUpDay ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.30)',
                    minHeight: h > 0 ? 1 : 0,
                  }}
                />
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
