import { renderMarkdown } from '../utils/markdown.js'

const CONFIGS = {
  BUY: {
    gradient:  'from-emerald-400 via-teal-500 to-cyan-500',
    glow:      'rgba(16,185,129,0.20)',
    barColor:  'bg-gradient-to-r from-emerald-400 to-teal-500',
    label:     'Strong Buy Signal',
    sublabel:  'Analysts recommend accumulating',
    signalIcon: '↑',
  },
  HOLD: {
    gradient:  'from-amber-400 via-orange-400 to-yellow-400',
    glow:      'rgba(245,158,11,0.18)',
    barColor:  'bg-gradient-to-r from-amber-400 to-orange-400',
    label:     'Neutral — Hold',
    sublabel:  'Monitor for entry opportunity',
    signalIcon: '→',
  },
  SELL: {
    gradient:  'from-rose-400 via-red-500 to-pink-500',
    glow:      'rgba(239,68,68,0.18)',
    barColor:  'bg-gradient-to-r from-rose-400 to-red-500',
    label:     'Sell Signal',
    sublabel:  'Consider reducing exposure',
    signalIcon: '↓',
  },
}

const DEFAULT_CFG = CONFIGS.HOLD

const AGENT_SUMMARY_META = {
  market_agent:      { icon: '📈', label: 'Market',       bg: 'bg-sky-50',      border: 'border-sky-100',     title: 'text-sky-700'     },
  news_agent:        { icon: '📰', label: 'News',         bg: 'bg-violet-50',   border: 'border-violet-100',  title: 'text-violet-700'  },
  sentiment_agent:   { icon: '🎯', label: 'Sentiment',    bg: 'bg-amber-50',    border: 'border-amber-100',   title: 'text-amber-700'   },
  technical_agent:   { icon: '📊', label: 'Technical',    bg: 'bg-cyan-50',     border: 'border-cyan-100',    title: 'text-cyan-700'    },
  fundamental_agent: { icon: '🏛️', label: 'Fundamentals', bg: 'bg-indigo-50',   border: 'border-indigo-100',  title: 'text-indigo-700'  },
  bull_agent:        { icon: '🐂', label: 'Bull Case',    bg: 'bg-emerald-50',  border: 'border-emerald-100', title: 'text-emerald-700' },
  bear_agent:        { icon: '🐻', label: 'Bear Case',    bg: 'bg-rose-50',     border: 'border-rose-100',    title: 'text-rose-700'    },
}

const AGENT_DISPLAY_ORDER = [
  'market_agent','news_agent','sentiment_agent','technical_agent',
  'fundamental_agent','bull_agent','bear_agent',
]

function ConfidenceMeter({ confidence }) {
  const radius = 38
  const circ   = 2 * Math.PI * radius
  const offset = circ * (1 - confidence / 100)
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="8"/>
          <circle cx="50" cy="50" r={radius} fill="none" stroke="white" strokeWidth="8"
                  strokeDasharray={circ} strokeDashoffset={offset} strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 1.4s cubic-bezier(.22,1,.36,1)' }}/>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="num text-white text-2xl font-bold leading-none">{confidence}</span>
          <span className="text-white/70 text-[11px] font-semibold">%</span>
        </div>
      </div>
      <p className="text-white/70 text-[10px] font-bold uppercase tracking-widest">Confidence</p>
    </div>
  )
}

function SignalBar({ confidence, cfg }) {
  const zones = ['Weak', 'Moderate', 'Strong', 'High']
  const thresholds = [40, 70, 85, 100]
  const activeZone = thresholds.findIndex(t => confidence <= t)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex gap-1">
        {zones.map((_, i) => (
          <div key={i} className="flex-1">
            <div className={`h-1.5 rounded-full transition-all duration-500 ${i <= activeZone ? cfg.barColor : 'bg-white/20'}`}
                 style={{ transitionDelay: `${i * 100}ms` }}/>
          </div>
        ))}
      </div>
      <div className="flex justify-between">
        {zones.map((z, i) => (
          <p key={z} className={`text-[9px] font-bold uppercase tracking-wider ${i === activeZone ? 'text-white' : 'text-white/35'}`}>
            {z}
          </p>
        ))}
      </div>
    </div>
  )
}

function AgentSummaryCard({ agentKey, report }) {
  const meta = AGENT_SUMMARY_META[agentKey]
  if (!meta || !report) return null

  // Strip markdown and get first ~180 chars
  const plain = report
    .replace(/#+\s*/g, '')
    .replace(/\*+/g, '')
    .replace(/\n+/g, ' ')
    .trim()
    .slice(0, 180)

  return (
    <div className={`rounded-xl p-3.5 border ${meta.bg} ${meta.border} hover:shadow-sm transition-shadow`}>
      <div className="flex items-center gap-1.5 mb-2">
        <span className="text-sm">{meta.icon}</span>
        <span className={`text-[10px] font-bold uppercase tracking-wider ${meta.title}`}>{meta.label}</span>
      </div>
      <p className="text-xs text-slate-600 leading-relaxed line-clamp-4">{plain}…</p>
    </div>
  )
}

export default function VerdictBanner({ decision, confidence, report, agentReports }) {
  const cfg = CONFIGS[decision] ?? DEFAULT_CFG

  return (
    <div className="rounded-3xl overflow-hidden border border-white/60"
         style={{ boxShadow: `0 16px 48px ${cfg.glow}, 0 2px 8px rgba(0,0,0,0.06)` }}>

      {/* ── Gradient Hero ── */}
      <div className={`bg-gradient-to-br ${cfg.gradient} px-6 py-6`}>
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1">
            <p className="text-white/65 text-[10px] font-bold uppercase tracking-widest mb-2">
              Portfolio Manager · Final Verdict
            </p>
            <div className="flex items-baseline gap-3 mb-1">
              <span className="text-white text-5xl font-black tracking-tight leading-none">{decision}</span>
              <span className="text-white/80 text-3xl font-bold">{cfg.signalIcon}</span>
            </div>
            <p className="text-white/85 text-sm font-semibold">{cfg.label}</p>
            <p className="text-white/55 text-xs mt-0.5">{cfg.sublabel}</p>
            <div className="mt-5 max-w-xs">
              <SignalBar confidence={confidence} cfg={cfg} />
            </div>
          </div>
          <ConfidenceMeter confidence={confidence} />
        </div>
      </div>

      {/* ── Body ── */}
      <div className="bg-white px-6 py-5 space-y-6">

        {/* PM Reasoning */}
        <div>
          <p className="section-label mb-3">Portfolio Manager Reasoning</p>
          <div className="prose-report text-sm leading-relaxed"
               dangerouslySetInnerHTML={renderMarkdown(report)} />
        </div>

        {/* ── Analysis Summary Grid ── */}
        {agentReports && Object.keys(agentReports).length > 0 && (
          <div>
            <p className="section-label mb-3">Analysis Summary — All Agents</p>
            <div className="grid grid-cols-2 gap-3">
              {AGENT_DISPLAY_ORDER.map(key => (
                agentReports[key]
                  ? <AgentSummaryCard key={key} agentKey={key} report={agentReports[key].report} />
                  : null
              ))}
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <div className="flex items-start gap-2 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
          <span className="text-slate-400 text-sm mt-0.5">ℹ</span>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            AI-generated analysis for educational purposes only. Not financial advice.
            Always consult a licensed financial advisor before making investment decisions.
          </p>
        </div>
      </div>
    </div>
  )
}
