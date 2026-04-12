import { motion } from 'framer-motion'

const AGENT_META = {
  market_agent:      { icon: '📈', color: '#38BDF8', glow: 'rgba(56,189,248,0.6)', label: 'Market' },
  news_agent:        { icon: '📰', color: '#A78BFA', glow: 'rgba(167,139,250,0.6)', label: 'News' },
  sentiment_agent:   { icon: '🎯', color: '#FBBF24', glow: 'rgba(251,191,36,0.6)', label: 'Sentiment' },
  technical_agent:   { icon: '📊', color: '#22D3EE', glow: 'rgba(34,211,238,0.6)', label: 'Technical' },
  fundamental_agent: { icon: '🏛️', color: '#818CF8', glow: 'rgba(129,140,248,0.6)', label: 'Fundamental' },
  bull_agent:        { icon: '🐂', color: '#34D399', glow: 'rgba(52,211,153,0.6)', label: 'Bull' },
  bear_agent:        { icon: '🐻', color: '#FB7185', glow: 'rgba(251,113,133,0.6)', label: 'Bear' },
  verdict_agent:     { icon: '⚖️', color: '#C084FC', glow: 'rgba(192,132,252,0.6)', label: 'Verdict' },
}

const DEFAULT_META = { icon: '🤖', color: '#94A3B8', glow: 'rgba(148,163,184,0.4)', label: 'Agent' }

const nodeVariants = {
  waiting: {
    scale: 1,
    opacity: 0.4,
    filter: 'grayscale(80%)',
  },
  running: {
    scale: 1.2,
    opacity: 1,
    filter: 'grayscale(0%)',
    transition: {
      type: 'spring',
      stiffness: 400,
      damping: 25,
    },
  },
  completed: {
    scale: 1,
    opacity: 1,
    filter: 'grayscale(0%)',
  },
  error: {
    scale: 0.95,
    opacity: 0.8,
  },
}

const lineVariants = {
  waiting: { opacity: 0.2 },
  running: { opacity: 1 },
  completed: { opacity: 0.6 },
}

export default function AgentTimeline({ agents, statuses, activeAgent, onSelect, selectedAgent }) {
  const completedCount = agents.filter(a => ['completed', 'error'].includes(statuses[a.key] ?? 'waiting')).length
  const runningIndex = agents.findIndex(a => statuses[a.key] === 'running')
  const progressPercent = runningIndex >= 0
    ? (runningIndex / (agents.length - 1)) * 100
    : completedCount > 0
      ? ((completedCount - 1) / (agents.length - 1)) * 100
      : 0

  return (
    <div className="relative px-2 py-3">
      {/* Connecting track */}
      <div className="absolute top-[38px] left-10 right-10 h-[2px] z-0 rounded-full"
           style={{
             background: 'linear-gradient(90deg, rgba(99,102,241,0.2), rgba(6,184,212,0.4) 50%, rgba(99,102,241,0.2))',
             boxShadow: '0 0 10px rgba(99,102,241,0.3)',
           }} />

      {/* Progress fill with glow */}
      <motion.div
        className="absolute top-[38px] left-10 h-[2px] z-0 rounded-full"
        initial={{ width: '0%' }}
        animate={{ width: `${progressPercent}%` }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        style={{
          background: 'linear-gradient(90deg, #6366F1, #06B6D4)',
          boxShadow: '0 0 15px rgba(99,102,241,0.6), 0 0 30px rgba(6,184,212,0.3)',
        }} />

      {/* Energy pulse traveling along the line */}
      {runningIndex >= 0 && runningIndex < agents.length - 1 && (
        <motion.div
          className="absolute top-[37px] left-10 h-[4px] z-10 rounded-full"
          initial={{ left: '10%', opacity: 0 }}
          animate={{
            left: `${10 + (progressPercent * 0.9)}%`,
            opacity: [0, 1, 1, 0],
          }}
          transition={{
            duration: 1.5,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          style={{
            width: '60px',
            background: 'linear-gradient(90deg, transparent, #6366F1, #06B6D4, transparent)',
            filter: 'drop-shadow(0 0 8px rgba(99,102,241,0.8))',
          }}
        />
      )}

      {/* Steps */}
      <div className="relative z-10 flex items-start justify-between gap-1">
        {agents.map((agent, idx) => {
          const meta = AGENT_META[agent.key] ?? DEFAULT_META
          const status = statuses[agent.key] ?? 'waiting'
          const isRunning = status === 'running'
          const isCompleted = status === 'completed'
          const isError = status === 'error'
          const isSelected = selectedAgent === agent.key
          const hasReport = isCompleted || isError

          return (
            <motion.button
              key={agent.key}
              onClick={() => hasReport && onSelect(agent.key === selectedAgent ? null : agent.key)}
              className={`relative flex flex-col items-center gap-2 min-w-0 flex-1 cursor-${hasReport ? 'pointer' : 'default'}`}
              variants={nodeVariants}
              animate={isRunning ? 'running' : isCompleted ? 'completed' : isError ? 'error' : 'waiting'}
              initial={{ opacity: 0, y: 20 }}
              transition={{ delay: idx * 0.05, duration: 0.3 }}
              whileHover={hasReport ? { scale: 1.05 } : {}}
              whileTap={hasReport ? { scale: 0.95 } : {}}
            >
              {/* Glow effect behind node */}
              {(isRunning || isCompleted) && (
                <motion.div
                  className="absolute inset-0 rounded-2xl blur-xl -z-10"
                  animate={{
                    opacity: isRunning ? [0.4, 0.8, 0.4] : 0.5,
                    scale: isRunning ? [1, 1.2, 1] : 1,
                  }}
                  transition={{
                    duration: isRunning ? 1.5 : 0.3,
                    repeat: isRunning ? Infinity : 0,
                    ease: 'easeInOut',
                  }}
                  style={{ backgroundColor: meta.color }}
                />
              )}

              {/* Node circle */}
              <div
                className={`relative w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                  isRunning
                    ? 'ring-4 ring-offset-4 ring-offset-[#0a0a0f]'
                    : isCompleted
                      ? isSelected ? 'ring-4 ring-offset-4 ring-offset-[#0a0a0f]' : 'ring-2 ring-offset-2 ring-offset-[#0a0a0f]'
                      : isError
                        ? 'ring-2 ring-rose-500/50 ring-offset-2 ring-offset-[#0a0a0f]'
                        : 'ring-2 ring-white/10 ring-offset-2 ring-offset-[#0a0a0f]'
                }`}
                style={{
                  background: isRunning || isCompleted
                    ? `linear-gradient(135deg, ${meta.color}, ${meta.color}dd)`
                    : isError
                      ? 'rgba(244,63,94,0.2)'
                      : 'rgba(255,255,255,0.05)',
                  boxShadow: isRunning
                    ? `0 0 30px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.3)`
                    : isCompleted
                      ? `0 0 20px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.2)`
                      : 'none',
                  ringColor: isRunning || isCompleted ? meta.color : undefined,
                }}
              >
                {isRunning ? (
                  <div className="relative">
                    <span className="text-2xl filter drop-shadow-lg">{meta.icon}</span>
                    <motion.div
                      className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#0a0a0f]"
                      animate={{ rotate: 360 }}
                      transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                      style={{ backgroundColor: meta.color }}
                    />
                  </div>
                ) : isCompleted ? (
                  <span className="text-2xl filter drop-shadow-lg">{meta.icon}</span>
                ) : isError ? (
                  <span className="text-lg">⚠️</span>
                ) : (
                  <span className="text-xl opacity-30">{meta.icon}</span>
                )}

                {/* Completed checkmark */}
                {isCompleted && (
                  <motion.div
                    className="absolute -top-1 -right-1 w-5 h-5 bg-[#0a0a0f] rounded-full flex items-center justify-center shadow-lg ring-2 ring-emerald-400"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                  >
                    <svg className="w-3 h-3 text-emerald-400" fill="none" viewBox="0 0 10 8">
                      <path d="M1 4l3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </motion.div>
                )}
              </div>

              {/* Step number + label */}
              <div className="text-center px-1">
                <motion.p
                  className={`text-[9px] font-bold uppercase tracking-widest mb-0.5 transition-colors ${
                    isRunning ? 'text-cyan-400' : isCompleted ? 'text-slate-500' : 'text-slate-600'
                  }`}
                  animate={isRunning ? { opacity: [0.5, 1, 0.5] } : {}}
                  transition={{ duration: 1.5, repeat: Infinity }}
                >
                  {String(idx + 1).padStart(2, '0')}
                </motion.p>
                <motion.p
                  className={`text-[10px] font-semibold leading-tight transition-colors ${
                    isRunning ? 'text-cyan-300' : isCompleted ? (isSelected ? 'text-indigo-400' : 'text-slate-400') : isError ? 'text-rose-400' : 'text-slate-600'
                  }`}
                  animate={isRunning ? { textShadow: `0 0 10px ${meta.glow}` } : {}}
                >
                  {agent.label}
                </motion.p>
                {isRunning && (
                  <motion.p
                    className="text-[9px] text-cyan-500 mt-0.5"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  >
                    analyzing…
                  </motion.p>
                )}
                {isCompleted && hasReport && !isRunning && (
                  <motion.p
                    className={`text-[9px] mt-0.5 transition-colors ${
                      isSelected ? 'text-indigo-400 font-medium' : 'text-slate-600 group-hover:text-indigo-400'
                    }`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    {isSelected ? 'collapse ↑' : 'view ↓'}
                  </motion.p>
                )}
              </div>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}
