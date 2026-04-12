import { motion } from 'framer-motion'
import { renderMarkdown } from '../utils/markdown.js'

const CONFIGS = {
  BUY: {
    gradient:  'linear-gradient(135deg, #10B981, #14B8A6, #06B6D4)',
    glow:      'rgba(16,185,129,0.4)',
    barColor:  '#10B981',
    label:     'Strong Buy Signal',
    sublabel:  'Analysts recommend accumulating',
    signalIcon: '↑',
  },
  HOLD: {
    gradient:  'linear-gradient(135deg, #F59E0B, #F97316, #FB923C)',
    glow:      'rgba(245,158,11,0.4)',
    barColor:  '#F59E0B',
    label:     'Neutral — Hold',
    sublabel:  'Monitor for entry opportunity',
    signalIcon: '→',
  },
  SELL: {
    gradient:  'linear-gradient(135deg, #EF4444, #DC2626, #EC4899)',
    glow:      'rgba(239,68,68,0.4)',
    barColor:  '#EF4444',
    label:     'Sell Signal',
    sublabel:  'Consider reducing exposure',
    signalIcon: '↓',
  },
}

const DEFAULT_CFG = CONFIGS.HOLD

const AGENT_SUMMARY_META = {
  market_agent:      { icon: '📈', label: 'Market',       color: '#38BDF8' },
  news_agent:        { icon: '📰', label: 'News',         color: '#A78BFA' },
  sentiment_agent:   { icon: '🎯', label: 'Sentiment',    color: '#FBBF24' },
  technical_agent:   { icon: '📊', label: 'Technical',    color: '#22D3EE' },
  fundamental_agent: { icon: '🏛️', label: 'Fundamentals', color: '#818CF8' },
  bull_agent:        { icon: '🐂', label: 'Bull Case',    color: '#34D399' },
  bear_agent:        { icon: '🐻', label: 'Bear Case',    color: '#FB7185' },
}

const AGENT_DISPLAY_ORDER = [
  'market_agent','news_agent','sentiment_agent','technical_agent',
  'fundamental_agent','bull_agent','bear_agent',
]

function ConfidenceMeter({ confidence }) {
  const radius = 38
  const circ = 2 * Math.PI * radius
  const offset = circ * (1 - confidence / 100)

  return (
    <motion.div
      className="flex flex-col items-center gap-1"
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.3, type: 'spring', stiffness: 200 }}
    >
      <div className="relative w-28 h-28">
        <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="ringGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="50%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.15)"
            strokeWidth="8"
          />
          <motion.circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="url(#ringGradient)"
            strokeWidth="8"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.4, ease: [0.34, 1.56, 0.64, 1] }}
            strokeLinecap="round"
            style={{ filter: 'drop-shadow(0 0 8px rgba(16,185,129,0.6))' }}
          />
        </svg>
        <motion.div
          className="absolute inset-0 flex flex-col items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <motion.span
            className="num text-white text-3xl font-black leading-none"
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
          >
            {confidence}
          </motion.span>
          <span className="text-white/70 text-[11px] font-bold">%</span>
        </motion.div>
      </div>
      <p className="text-white/70 text-[10px] font-bold uppercase tracking-widest">Confidence</p>
    </motion.div>
  )
}

function SignalBar({ confidence, cfg }) {
  const zones = ['Weak', 'Moderate', 'Strong', 'High']
  const thresholds = [40, 70, 85, 100]
  const activeZone = thresholds.findIndex(t => confidence <= t)

  return (
    <motion.div
      className="flex flex-col gap-1.5"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
    >
      <div className="flex gap-1">
        {zones.map((_, i) => (
          <motion.div
            key={i}
            className="flex-1 h-2 rounded-full overflow-hidden"
            initial={{ opacity: 0.2 }}
            animate={{
              opacity: i <= activeZone ? 1 : 0.2,
              scale: i <= activeZone ? [0.9, 1.05, 1] : 1,
            }}
            transition={{
              delay: 0.5 + i * 0.1,
              duration: 0.4,
            }}
          >
            <div
              className="h-full w-full rounded-full"
              style={{
                background: i <= activeZone
                  ? `linear-gradient(90deg, ${cfg.barColor}, ${cfg.barColor}dd)`
                  : 'rgba(255,255,255,0.15)',
                boxShadow: i <= activeZone ? `0 0 10px ${cfg.barColor}` : 'none',
              }}
            />
          </motion.div>
        ))}
      </div>
      <div className="flex justify-between">
        {zones.map((z, i) => (
          <motion.p
            key={z}
            className={`text-[9px] font-bold uppercase tracking-wider ${
              i === activeZone ? 'text-white font-black' : 'text-white/30'
            }`}
            animate={i === activeZone ? { textShadow: '0 0 10px rgba(255,255,255,0.5)' } : {}}
          >
            {z}
          </motion.p>
        ))}
      </div>
    </motion.div>
  )
}

function AgentSummaryCard({ agentKey, report, index }) {
  const meta = AGENT_SUMMARY_META[agentKey]
  if (!meta || !report) return null

  const plain = report
    .replace(/#+\s*/g, '')
    .replace(/\*+/g, '')
    .replace(/\n+/g, ' ')
    .trim()
    .slice(0, 180)

  return (
    <motion.div
      className="rounded-xl p-3.5 border backdrop-blur-sm transition-all duration-300 hover:shadow-lg cursor-default"
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.6 + index * 0.08, duration: 0.4 }}
      whileHover={{ scale: 1.02, y: -2 }}
      style={{
        background: 'rgba(255,255,255,0.03)',
        borderColor: `${meta.color}40`,
        boxShadow: `0 4px 12px ${meta.color}20`,
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="text-lg filter drop-shadow-lg">{meta.icon}</span>
        <span
          className="text-[10px] font-bold uppercase tracking-wider"
          style={{ color: meta.color, textShadow: `0 0 8px ${meta.color}60` }}
        >
          {meta.label}
        </span>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed line-clamp-4">{plain}…</p>
    </motion.div>
  )
}

function CinematicFlash({ decision }) {
  const cfg = CONFIGS[decision] ?? DEFAULT_CFG

  return (
    <motion.div
      className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0] }}
      transition={{ duration: 1.2, times: [0, 0.1, 1] }}
      style={{ background: cfg.gradient }}
    >
      <motion.div
        className="text-center"
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.05, duration: 0.3 }}
      >
        <motion.p
          className="text-9xl font-black text-white mb-4"
          animate={{ textShadow: ['0 0 20px rgba(255,255,255,0.5)', '0 0 60px rgba(255,255,255,0.9)', '0 0 20px rgba(255,255,255,0.5)'] }}
          transition={{ duration: 0.6 }}
        >
          {decision}
        </motion.p>
        <motion.p
          className="text-2xl font-bold text-white/90 uppercase tracking-widest"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.6 }}
        >
          {cfg.label}
        </motion.p>
      </motion.div>
    </motion.div>
  )
}

export default function VerdictBanner({ decision, confidence, report, agentReports, showFlash = true }) {
  const cfg = CONFIGS[decision] ?? DEFAULT_CFG

  return (
    <>
      {showFlash && <CinematicFlash decision={decision} />}

      <motion.div
        className="rounded-3xl overflow-hidden border backdrop-blur-xl"
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.2, duration: 0.6, type: 'spring' }}
        style={{
          background: 'rgba(13,13,26,0.8)',
          borderColor: 'rgba(255,255,255,0.1)',
          boxShadow: `0 20px 60px ${cfg.glow}, 0 0 0 1px rgba(255,255,255,0.05) inset`,
        }}
      >
        {/* ── Gradient Hero ── */}
        <motion.div
          className="px-6 py-6 relative overflow-hidden"
          style={{ background: cfg.gradient }}
        >
          {/* Animated background pattern */}
          <motion.div
            className="absolute inset-0 opacity-20"
            animate={{
              backgroundPosition: ['0% 0%', '100% 100%'],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
            style={{
              backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.3) 0%, transparent 50%), radial-gradient(circle at 80% 50%, rgba(255,255,255,0.2) 0%, transparent 50%)',
              backgroundSize: '200% 200%',
            }}
          />

          <div className="relative flex items-start justify-between gap-6">
            <div className="flex-1">
              <motion.p
                className="text-white/70 text-[10px] font-bold uppercase tracking-widest mb-2"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 }}
              >
                Portfolio Manager · Final Verdict
              </motion.p>
              <div className="flex items-baseline gap-3 mb-1">
                <motion.span
                  className="text-white text-6xl font-black tracking-tight leading-none"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.4, type: 'spring', stiffness: 400 }}
                >
                  {decision}
                </motion.span>
                <motion.span
                  className="text-white/80 text-4xl font-bold"
                  initial={{ opacity: 0, rotate: -45 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  {cfg.signalIcon}
                </motion.span>
              </div>
              <motion.p
                className="text-white/90 text-sm font-bold"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                {cfg.label}
              </motion.p>
              <motion.p
                className="text-white/60 text-xs mt-0.5"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
              >
                {cfg.sublabel}
              </motion.p>
              <motion.div
                className="mt-5 max-w-xs"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.7 }}
              >
                <SignalBar confidence={confidence} cfg={cfg} />
              </motion.div>
            </div>
            <ConfidenceMeter confidence={confidence} />
          </div>
        </motion.div>

        {/* ── Body ── */}
        <div className="bg-[#0a0a0f]/50 px-6 py-5 space-y-6 backdrop-blur-sm">
          {/* PM Reasoning */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <p className="section-label mb-3" style={{ color: '#64748B' }}>Portfolio Manager Reasoning</p>
            <div
              className="prose-report text-sm leading-relaxed"
              dangerouslySetInnerHTML={renderMarkdown(report)}
            />
          </motion.div>

          {/* Analysis Summary Grid */}
          {agentReports && Object.keys(agentReports).length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
            >
              <p className="section-label mb-3" style={{ color: '#64748B' }}>Analysis Summary — All Agents</p>
              <div className="grid grid-cols-2 gap-3">
                {AGENT_DISPLAY_ORDER.map((key, index) =>
                  agentReports[key]
                    ? <AgentSummaryCard key={key} agentKey={key} report={agentReports[key].report} index={index} />
                    : null
                )}
              </div>
            </motion.div>
          )}

          {/* Disclaimer */}
          <motion.div
            className="flex items-start gap-2 rounded-xl px-4 py-3 border"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            style={{
              background: 'rgba(255,255,255,0.02)',
              borderColor: 'rgba(255,255,255,0.08)',
            }}
          >
            <span className="text-slate-500 text-sm mt-0.5">ℹ</span>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              AI-generated analysis for educational purposes only. Not financial advice.
              Always consult a licensed financial advisor before making investment decisions.
            </p>
          </motion.div>
        </div>
      </motion.div>
    </>
  )
}
