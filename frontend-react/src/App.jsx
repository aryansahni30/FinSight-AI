import { useState, useEffect, useRef, useCallback } from 'react'
import AgentTimeline from './components/AgentTimeline.jsx'
import QuoteBar      from './components/QuoteBar.jsx'
import PriceChart    from './components/PriceChart.jsx'
import ReportCard    from './components/ReportCard.jsx'
import VerdictBanner from './components/VerdictBanner.jsx'

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:5001'

const AGENT_ORDER = [
  { key: 'market_agent',      label: 'Market'       },
  { key: 'news_agent',        label: 'News'         },
  { key: 'sentiment_agent',   label: 'Sentiment'    },
  { key: 'technical_agent',   label: 'Technical'    },
  { key: 'fundamental_agent', label: 'Fundamentals' },
  { key: 'bull_agent',        label: 'Bull Case'    },
  { key: 'bear_agent',        label: 'Bear Case'    },
  { key: 'verdict_agent',     label: 'Verdict'      },
]

const EXAMPLES = ['AAPL', 'NVDA', 'TSLA', 'MSFT', 'AMZN', 'META']

function Chip({ children, onClick, active }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all duration-150 ${
        active
          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
          : 'bg-white text-slate-500 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
      }`}
    >
      {children}
    </button>
  )
}

function ProgressStrip({ completed, total, statusMsg }) {
  const pct = total ? Math.round((completed / total) * 100) : 0
  return (
    <div className="w-full max-w-2xl fade-in">
      <div className="flex justify-between text-[10px] font-semibold text-slate-400 mb-1.5">
        <span className="text-slate-600">{statusMsg || 'Starting…'}</span>
        <span className="num">{completed}/{total}</span>
      </div>
      <div className="h-1 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #6366F1, #8B5CF6, #A78BFA)',
            backgroundSize: '200% 100%',
          }}
        />
      </div>
    </div>
  )
}

export default function App() {
  const [ticker,        setTicker]        = useState('')
  const [isAnalyzing,   setIsAnalyzing]   = useState(false)
  const [agentStatuses, setAgentStatuses] = useState({})
  const [reports,       setReports]       = useState({})
  const [verdict,       setVerdict]       = useState(null)
  const [quote,         setQuote]         = useState(null)
  const [overview,      setOverview]      = useState(null)
  const [dailyPrices,   setDailyPrices]   = useState([])
  const [sma50,         setSma50]         = useState(null)
  const [sma200,        setSma200]        = useState(null)
  const [statusMsg,     setStatusMsg]     = useState('')
  const [error,         setError]         = useState('')
  const [selectedAgent, setSelectedAgent] = useState(null)

  const sseRef = useRef(null)

  const resetState = useCallback(() => {
    setAgentStatuses({})
    setReports({})
    setVerdict(null)
    setQuote(null)
    setOverview(null)
    setDailyPrices([])
    setSma50(null)
    setSma200(null)
    setStatusMsg('')
    setError('')
    setSelectedAgent(null)
  }, [])

  const startAnalysis = useCallback(() => {
    const sym = ticker.trim().toUpperCase()
    if (!sym) return
    if (sseRef.current) sseRef.current.close()
    resetState()
    setIsAnalyzing(true)

    const initial = {}
    AGENT_ORDER.forEach(a => { initial[a.key] = 'waiting' })
    setAgentStatuses(initial)

    const source = new EventSource(`${BACKEND_URL}/api/analyze/${encodeURIComponent(sym)}`)
    sseRef.current = source

    source.onmessage = ({ data }) => {
      let p
      try { p = JSON.parse(data) } catch { return }

      switch (p.type) {
        case 'status':
          setStatusMsg(p.message)
          break
        case 'quote':
          setQuote(p.data)
          setOverview(p.overview)
          if (p.daily_prices?.length) {
            setDailyPrices(p.daily_prices)
            // Compute SMAs from the prices (oldest-first array)
            const closes = p.daily_prices.map(d => parseFloat(d.close)).filter(v => !isNaN(v))
            if (closes.length >= 50)  setSma50(parseFloat((closes.slice(-50).reduce((a,b)=>a+b,0)/50).toFixed(2)))
            if (closes.length >= 200) setSma200(parseFloat((closes.slice(-200).reduce((a,b)=>a+b,0)/200).toFixed(2)))
          }
          break
        case 'agent_start':
          setAgentStatuses(prev => ({ ...prev, [p.agent]: 'running' }))
          setStatusMsg(`${p.label} is analyzing…`)
          break
        case 'agent_complete':
          setAgentStatuses(prev => ({ ...prev, [p.agent]: p.status ?? 'completed' }))
          if (p.agent !== 'verdict_agent') {
            setReports(prev => ({ ...prev, [p.agent]: { key: p.agent, label: p.label, report: p.report, status: p.status } }))
          }
          break
        case 'verdict':
          setAgentStatuses(prev => ({ ...prev, [p.agent]: p.status ?? 'completed' }))
          setVerdict({ decision: p.decision, confidence: p.confidence, report: p.report })
          break
        case 'error':
          setError(p.message)
          setIsAnalyzing(false)
          source.close()
          break
        case 'done':
          setStatusMsg(`Analysis complete for ${p.symbol}`)
          setIsAnalyzing(false)
          source.close()
          break
      }
    }

    source.onerror = () => {
      setIsAnalyzing(prev => {
        if (prev) setError('Backend connection lost. Is it running on port 5001?')
        return false
      })
      source.close()
    }
  }, [ticker, resetState])

  const handleKey = useCallback(e => {
    if (e.key === 'Enter' && !isAnalyzing) startAnalysis()
  }, [isAnalyzing, startAnalysis])

  useEffect(() => () => sseRef.current?.close(), [])


  const hasStarted     = Object.keys(agentStatuses).length > 0
  const completedCount = Object.values(agentStatuses).filter(s => s === 'completed' || s === 'error').length

  const handleSelectAgent = useCallback(key => {
    setSelectedAgent(prev => prev === key ? null : key)
  }, [])

  return (
    <div className="page-bg min-h-screen flex flex-col">

      {/* ── Header ── */}
      <header className="glass sticky top-0 z-30 px-6 py-3.5 flex items-center justify-between border-b border-white/60"
              style={{ boxShadow: '0 1px 16px rgba(99,102,241,0.06)' }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-sm">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 16 16">
              <path d="M2 11l3.5-4 3 3 3.5-5 2 2.5" stroke="currentColor" strokeWidth="1.5"
                    strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <div>
            <h1 className="font-bold text-slate-900 text-sm leading-none tracking-tight">FinSight AI</h1>
            <p className="text-slate-400 text-[10px] mt-0.5 font-medium">Multi-Agent Stock Analysis</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
          qwen3.5
        </div>
      </header>

      {/* ── Search ── */}
      <div className="px-6 pt-7 pb-5 flex flex-col items-center gap-4 flex-shrink-0">
        {!hasStarted && (
          <div className="text-center mb-1 fade-in">
            <h2 className="text-2xl font-bold text-slate-900 mb-1.5 tracking-tight">AI-powered stock analysis</h2>
            <p className="text-slate-500 text-sm max-w-md leading-relaxed">
              8 specialized agents analyze fundamentals, technicals, news &amp; sentiment —
              then debate before delivering a verdict.
            </p>
          </div>
        )}

        <div className="flex gap-2.5 w-full max-w-lg">
          <div className="flex-1 relative">
            <input
              type="text"
              value={ticker}
              onChange={e => setTicker(e.target.value.toUpperCase())}
              onKeyDown={handleKey}
              placeholder="Enter ticker symbol…"
              disabled={isAnalyzing}
              maxLength={10}
              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400
                         focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-indigo-400
                         disabled:opacity-50 shadow-sm font-semibold tracking-wide transition-all"
            />
            {ticker && !isAnalyzing && (
              <button onClick={() => setTicker('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-base">×</button>
            )}
          </div>
          <button
            onClick={startAnalysis}
            disabled={isAnalyzing || !ticker.trim()}
            className="btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold min-w-[110px] justify-center"
          >
            {isAnalyzing
              ? <><span className="spin text-base">◌</span><span>Running…</span></>
              : 'Analyze'}
          </button>
        </div>

        {!hasStarted && (
          <div className="flex gap-2 flex-wrap justify-center fade-in">
            {EXAMPLES.map(sym => (
              <Chip key={sym} active={ticker === sym} onClick={() => setTicker(sym)}>{sym}</Chip>
            ))}
          </div>
        )}

        {hasStarted && (
          <ProgressStrip completed={completedCount} total={AGENT_ORDER.length} statusMsg={statusMsg} />
        )}
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="mx-6 mb-4 px-4 py-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm fade-in flex items-center gap-2">
          <span className="text-rose-400 font-bold">⚠</span> {error}
        </div>
      )}

      {/* ── Main ── */}
      {hasStarted ? (
        <div className="flex-1 flex flex-col px-6 pb-10 gap-5">

          {/* Quote */}
          {quote && <QuoteBar quote={quote} overview={overview} />}

          {/* Price chart */}
          {dailyPrices.length > 0 && (
            <PriceChart
              prices={dailyPrices}
              symbol={ticker}
              sma50={sma50}
              sma200={sma200}
              quote={quote}
            />
          )}

          {/* Timeline card */}
          <div className="glass rounded-2xl p-5 border border-white/80"
               style={{ boxShadow: '0 4px 24px rgba(99,102,241,0.08)' }}>
            <div className="flex items-center justify-between mb-4">
              <p className="section-label">Agent Pipeline</p>
              {completedCount > 0 && (
                <span className="text-[10px] text-slate-400 font-medium">
                  {completedCount}/{AGENT_ORDER.length} complete
                  {verdict && <span className="ml-2 text-emerald-600 font-semibold">· Done ✓</span>}
                </span>
              )}
            </div>
            <AgentTimeline
              agents={AGENT_ORDER}
              statuses={agentStatuses}
              selectedAgent={selectedAgent}
              onSelect={handleSelectAgent}
              reports={reports}
              hasVerdict={!!verdict}
            />
          </div>

          {/* ── Detail panel (single agent report OR verdict+grid) ── */}
          <div>

            {/* Single agent report */}
            {selectedAgent && selectedAgent !== 'verdict_agent' && reports[selectedAgent] && (() => {
              const r = reports[selectedAgent]
              return (
                <div className="slide-up">
                  <div className="flex items-center gap-2 mb-3">
                    <p className="section-label">Agent Analysis</p>
                    <button
                      onClick={() => setSelectedAgent(null)}
                      className="ml-auto text-[10px] text-slate-400 hover:text-slate-600 font-medium px-2 py-0.5 rounded-full hover:bg-slate-100 transition-colors"
                    >
                      close ×
                    </button>
                  </div>
                  <ReportCard agentKey={r.key} label={r.label} report={r.report} status={r.status} />
                </div>
              )
            })()}

            {/* Verdict + full grid summary */}
            {selectedAgent === 'verdict_agent' && verdict && (
              <div className="slide-up space-y-5">
                <div>
                  <p className="section-label mb-3">Final Recommendation</p>
                  <VerdictBanner
                    decision={verdict.decision}
                    confidence={verdict.confidence}
                    report={verdict.report}
                    agentReports={reports}
                  />
                </div>
              </div>
            )}

            {/* Loading placeholder */}
            {!verdict && isAnalyzing && Object.keys(reports).length === 0 && (
              <div className="flex flex-col items-center justify-center h-48 gap-3 text-slate-400">
                <div className="w-10 h-10 rounded-full border-2 border-indigo-200 border-t-indigo-500 spin" />
                <p className="text-sm font-medium">Fetching market data…</p>
              </div>
            )}
          </div>
        </div>

      ) : (
        <div className="flex-1 flex items-start justify-center px-6 pb-12 pt-2">
          <div className="grid grid-cols-3 gap-4 max-w-2xl w-full fade-in">
            {[
              { icon: '📊', title: 'Technical Analysis', desc: 'RSI, MACD, SMA-50/200, support & resistance from live price data.' },
              { icon: '📰', title: 'News & Sentiment',   desc: 'Latest headlines scored for bullish or bearish signals.' },
              { icon: '🏛️', title: 'Fundamentals',       desc: 'P/E, EPS, revenue growth, and valuation vs. sector peers.' },
              { icon: '🐂', title: 'Bull Case',          desc: 'The strongest arguments for buying, built by an AI researcher.' },
              { icon: '🐻', title: 'Bear Case',          desc: 'Counterarguments and key risks, argued by a skeptic agent.' },
              { icon: '⚖️', title: 'Final Verdict',      desc: 'BUY / HOLD / SELL with confidence score and full reasoning.' },
            ].map(({ icon, title, desc }) => (
              <div key={title}
                   className="bg-white/80 rounded-2xl p-4 border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
                <span className="text-xl">{icon}</span>
                <h3 className="font-bold text-slate-800 text-sm mt-2 mb-1">{title}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <footer className="py-4 text-center text-[10px] text-slate-400 font-medium flex-shrink-0">
        FinSight AI · Educational use only · Not financial advice
      </footer>
    </div>
  )
}
