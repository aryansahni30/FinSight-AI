const AGENT_META = {
  market_agent:      { icon: '📈', color: 'from-sky-400 to-blue-500',      ring: 'ring-sky-300',     bg: 'bg-sky-50',     text: 'text-sky-700',     dot: '#38BDF8' },
  news_agent:        { icon: '📰', color: 'from-violet-400 to-purple-500', ring: 'ring-violet-300',  bg: 'bg-violet-50',  text: 'text-violet-700',  dot: '#A78BFA' },
  sentiment_agent:   { icon: '🎯', color: 'from-amber-400 to-orange-500',  ring: 'ring-amber-300',   bg: 'bg-amber-50',   text: 'text-amber-700',   dot: '#FBBF24' },
  technical_agent:   { icon: '📊', color: 'from-cyan-400 to-teal-500',     ring: 'ring-cyan-300',    bg: 'bg-cyan-50',    text: 'text-cyan-700',    dot: '#22D3EE' },
  fundamental_agent: { icon: '🏛️', color: 'from-indigo-400 to-blue-600',   ring: 'ring-indigo-300',  bg: 'bg-indigo-50',  text: 'text-indigo-700',  dot: '#818CF8' },
  bull_agent:        { icon: '🐂', color: 'from-emerald-400 to-green-500', ring: 'ring-emerald-300', bg: 'bg-emerald-50', text: 'text-emerald-700', dot: '#34D399' },
  bear_agent:        { icon: '🐻', color: 'from-rose-400 to-red-500',      ring: 'ring-rose-300',    bg: 'bg-rose-50',    text: 'text-rose-700',    dot: '#FB7185' },
  verdict_agent:     { icon: '⚖️', color: 'from-purple-400 to-indigo-600', ring: 'ring-purple-300',  bg: 'bg-purple-50',  text: 'text-purple-700',  dot: '#C084FC' },
}

const DEFAULT_META = { icon: '🤖', color: 'from-slate-300 to-slate-400', ring: 'ring-slate-200', bg: 'bg-slate-50', text: 'text-slate-600', dot: '#94A3B8' }

export default function AgentTimeline({ agents, statuses, activeAgent, onSelect, selectedAgent }) {
  return (
    <div className="relative px-2 py-2">
      {/* Connecting track */}
      <div className="absolute top-[34px] left-8 right-8 h-[2px] z-0"
           style={{ background: 'linear-gradient(90deg, #E0E7FF, #C7D2FE 50%, #E0E7FF)' }} />

      {/* Progress fill */}
      <div className="absolute top-[34px] left-8 h-[2px] z-0 transition-all duration-700"
           style={{
             width: (() => {
               const total = agents.length
               const done = agents.filter(a => ['completed','error'].includes(statuses[a.key] ?? 'waiting')).length
               const running = agents.findIndex(a => statuses[a.key] === 'running')
               const pct = running >= 0 ? (running / (total - 1)) * 100 : (done > 0 ? ((done - 1) / (total - 1)) * 100 : 0)
               return `calc(${pct}% * (100% - 64px) / 100%)`
             })(),
             background: 'linear-gradient(90deg, #6366F1, #8B5CF6)',
           }} />

      {/* Steps */}
      <div className="relative z-10 flex items-start justify-between gap-1">
        {agents.map((agent, idx) => {
          const meta   = AGENT_META[agent.key] ?? DEFAULT_META
          const status = statuses[agent.key] ?? 'waiting'
          const isRunning   = status === 'running'
          const isCompleted = status === 'completed'
          const isError     = status === 'error'
          const isSelected  = selectedAgent === agent.key
          const hasReport   = isCompleted || isError

          return (
            <button
              key={agent.key}
              onClick={() => hasReport && onSelect(agent.key === selectedAgent ? null : agent.key)}
              className={`flex flex-col items-center gap-1.5 group min-w-0 flex-1 transition-all duration-200 ${hasReport ? 'cursor-pointer' : 'cursor-default'}`}
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              {/* Node */}
              <div className={`relative w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-sm
                ${isRunning   ? `bg-gradient-to-br ${meta.color} shadow-lg ring-4 ring-offset-2 ring-indigo-200 step-running` :
                  isCompleted ? `bg-gradient-to-br ${meta.color} shadow-md ${isSelected ? 'ring-4 ring-offset-2 ring-indigo-400 scale-110' : 'ring-2 ring-white hover:scale-105'}` :
                  isError     ? 'bg-rose-100 ring-2 ring-rose-200 ring-offset-1' :
                                'bg-white ring-2 ring-slate-100'
                }`}
              >
                {isRunning ? (
                  <div className="relative">
                    <span className="text-2xl">{meta.icon}</span>
                    <div className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white bg-indigo-400 spin" />
                  </div>
                ) : isCompleted ? (
                  <span className="text-2xl">{meta.icon}</span>
                ) : isError ? (
                  <span className="text-lg">⚠️</span>
                ) : (
                  <span className="text-xl opacity-30">{meta.icon}</span>
                )}

                {/* Completed checkmark */}
                {isCompleted && (
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-sm ring-1 ring-emerald-200">
                    <svg className="w-2.5 h-2.5 text-emerald-500" fill="none" viewBox="0 0 10 8">
                      <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                )}
              </div>

              {/* Step number + label */}
              <div className="text-center px-1">
                <p className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 transition-colors
                  ${isRunning ? 'text-indigo-500' : isCompleted ? 'text-slate-400' : 'text-slate-300'}`}>
                  {String(idx + 1).padStart(2, '0')}
                </p>
                <p className={`text-[10px] font-semibold leading-tight transition-colors
                  ${isRunning   ? 'text-indigo-700' :
                    isCompleted ? (isSelected ? 'text-indigo-600' : 'text-slate-700') :
                    isError     ? 'text-rose-500' :
                                  'text-slate-400'}`}>
                  {agent.label}
                </p>
                {isRunning && (
                  <p className="text-[9px] text-indigo-400 mt-0.5 fade-in">analyzing…</p>
                )}
                {isCompleted && hasReport && !isRunning && (
                  <p className={`text-[9px] mt-0.5 transition-colors ${isSelected ? 'text-indigo-500 font-medium' : 'text-slate-300 group-hover:text-indigo-400'}`}>
                    {isSelected ? 'collapse ↑' : 'view ↓'}
                  </p>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
