import { renderMarkdown } from '../utils/markdown.js'

const AGENT_STYLES = {
  market_agent:      { gradient: 'from-sky-400 to-blue-500',      badge: 'bg-sky-50 text-sky-700 ring-sky-200',         icon: '📈', label: 'Market Analyst'       },
  news_agent:        { gradient: 'from-violet-400 to-purple-500', badge: 'bg-violet-50 text-violet-700 ring-violet-200', icon: '📰', label: 'News Analyst'         },
  sentiment_agent:   { gradient: 'from-amber-400 to-orange-500',  badge: 'bg-amber-50 text-amber-700 ring-amber-200',    icon: '🎯', label: 'Sentiment Analyst'    },
  technical_agent:   { gradient: 'from-cyan-400 to-teal-500',     badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200',       icon: '📊', label: 'Technical Analyst'    },
  fundamental_agent: { gradient: 'from-indigo-400 to-blue-600',   badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200', icon: '🏛️', label: 'Fundamentals Analyst' },
  bull_agent:        { gradient: 'from-emerald-400 to-green-500', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: '🐂', label: 'Bull Researcher'   },
  bear_agent:        { gradient: 'from-rose-400 to-red-500',      badge: 'bg-rose-50 text-rose-700 ring-rose-200',       icon: '🐻', label: 'Bear Researcher'      },
  verdict_agent:     { gradient: 'from-purple-400 to-indigo-500', badge: 'bg-purple-50 text-purple-700 ring-purple-200', icon: '⚖️', label: 'Portfolio Manager'    },
}

const DEFAULT = { gradient: 'from-slate-300 to-slate-400', badge: 'bg-slate-50 text-slate-600 ring-slate-200', icon: '🤖', label: 'Agent' }

export default function ReportCard({ agentKey, label, report, status }) {
  const s = AGENT_STYLES[agentKey] ?? DEFAULT

  return (
    <div className="slide-up bg-white/90 rounded-2xl shadow-sm border border-slate-100 overflow-hidden"
         style={{ boxShadow: '0 2px 16px rgba(99,102,241,0.08)' }}>

      {/* Gradient accent bar */}
      <div className={`h-[3px] bg-gradient-to-r ${s.gradient}`} />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-center gap-2.5 mb-4">
          <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${s.gradient} flex items-center justify-center text-sm shadow-sm`}>
            <span>{s.icon}</span>
          </div>
          <div className="flex-1 min-w-0">
            <span className={`inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full ring-1 ${s.badge}`}>
              {label}
            </span>
          </div>
          {status === 'error' ? (
            <span className="text-[10px] font-medium text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full ring-1 ring-rose-200">
              unavailable
            </span>
          ) : (
            <span className="text-[10px] font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full ring-1 ring-emerald-200">
              complete
            </span>
          )}
        </div>

        {/* Report body */}
        <div className="prose-report text-sm leading-relaxed"
             dangerouslySetInnerHTML={renderMarkdown(report)} />
      </div>
    </div>
  )
}
