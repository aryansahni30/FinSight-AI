const AGENT_META = {
  market_agent:      { color: 'bg-sky-100 text-sky-600',      dot: 'bg-sky-400'     },
  news_agent:        { color: 'bg-violet-100 text-violet-600', dot: 'bg-violet-400'  },
  sentiment_agent:   { color: 'bg-amber-100 text-amber-600',   dot: 'bg-amber-400'   },
  technical_agent:   { color: 'bg-cyan-100 text-cyan-600',     dot: 'bg-cyan-400'    },
  fundamental_agent: { color: 'bg-indigo-100 text-indigo-600', dot: 'bg-indigo-400'  },
  bull_agent:        { color: 'bg-emerald-100 text-emerald-600',dot: 'bg-emerald-400'},
  bear_agent:        { color: 'bg-rose-100 text-rose-600',     dot: 'bg-rose-400'    },
  verdict_agent:     { color: 'bg-purple-100 text-purple-600', dot: 'bg-purple-400'  },
}

export default function AgentStatusRow({ agent, status, isLast }) {
  const meta = AGENT_META[agent.key] ?? { color: 'bg-slate-100 text-slate-500', dot: 'bg-slate-300' }

  const icon = {
    waiting:   <span className="text-slate-300 text-sm">○</span>,
    running:   <span className={`spin inline-block text-indigo-500 text-sm`}>◌</span>,
    completed: (
      <span className="flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100">
        <svg className="w-2.5 h-2.5 text-emerald-600" fill="none" viewBox="0 0 10 8">
          <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </span>
    ),
    error: <span className="text-rose-400 text-sm">✕</span>,
  }[status] ?? <span className="text-slate-300 text-sm">○</span>

  const isRunning   = status === 'running'
  const isCompleted = status === 'completed'

  return (
    <div className="relative flex items-start gap-3 py-1.5">
      {/* Connector line */}
      {!isLast && (
        <div className="absolute left-[11px] top-7 bottom-0 w-px bg-slate-100" />
      )}

      {/* Status icon */}
      <div className={`relative z-10 flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300 ${
        isRunning   ? 'bg-indigo-50 ring-2 ring-indigo-200 ring-offset-1' :
        isCompleted ? 'bg-white ring-1 ring-slate-200' :
                      'bg-white ring-1 ring-slate-150'
      }`}>
        {icon}
      </div>

      {/* Label */}
      <div className="flex-1 pt-0.5 pb-0.5 min-w-0">
        <span className={`text-xs font-medium transition-colors duration-200 ${
          isRunning   ? 'text-indigo-600' :
          isCompleted ? 'text-slate-700'  :
          status === 'error' ? 'text-rose-500' :
                        'text-slate-400'
        }`}>
          {agent.label}
        </span>
        {isRunning && (
          <p className="text-[10px] text-indigo-400 mt-0.5 fade-in">Analyzing…</p>
        )}
      </div>
    </div>
  )
}
