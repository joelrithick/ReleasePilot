import { useState, useEffect, useCallback } from 'react'
import { systemApi } from '../api'
import { StatusBadge, Loading, ErrorMsg, PageHeader } from '../components/ui'
import { RefreshCw, Lock, Unlock, AlertCircle, Database, Server } from 'lucide-react'

const SERVICES = [
  { key: 'release',     label: 'Release Management',           port: 8081, fn: 'healthRelease' },
  { key: 'deployment',  label: 'Deployment Orchestration',     port: 8082, fn: 'healthDeployment' },
  { key: 'healthEval',  label: 'Health Evaluation',            port: 8083, fn: 'healthEval' },
  { key: 'notification',label: 'Notification',                 port: 8084, fn: 'healthNotification' },
]

function CBIcon({ state }) {
  if (state === 'CLOSED')    return <Lock size={20} className="text-green-400" />
  if (state === 'OPEN')      return <Unlock size={20} className="text-red-400" />
  if (state === 'HALF_OPEN') return <AlertCircle size={20} className="text-yellow-400" />
  return null
}

const CB_EXPLAIN = {
  CLOSED:    'Normal operation. All calls passing through.',
  OPEN:      'Circuit open. Calls are short-circuited. Fallback active.',
  HALF_OPEN: 'Recovery mode. Probe calls allowed. Monitoring success rate.',
}

function PulseDot({ up }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      {up && (
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-50" />
      )}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${up ? 'bg-green-500' : 'bg-red-500'}`} />
    </span>
  )
}

export default function SystemHealth() {
  const [serviceHealth, setServiceHealth] = useState({})
  const [cbData, setCbData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [lastRefreshed, setLastRefreshed] = useState(null)
  const [refreshing, setRefreshing] = useState(false)

  const fetchAll = useCallback(async () => {
    setRefreshing(true)
    const results = await Promise.allSettled(
      SERVICES.map(s => systemApi[s.fn]())
    )
    const health = {}
    SERVICES.forEach((s, i) => {
      const r = results[i]
      if (r.status === 'fulfilled') {
        health[s.key] = { status: r.value.data.status, components: r.value.data.components }
      } else {
        health[s.key] = { status: 'DOWN', components: null }
      }
    })
    setServiceHealth(health)

    try {
      const cb = await systemApi.circuitBreakers()
      setCbData(cb.data?.circuitBreakers?.healthEvaluationService || null)
    } catch {
      setCbData(null)
    }

    setLastRefreshed(new Date())
    setLoading(false)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    fetchAll()
    const t = setInterval(fetchAll, 8000)
    return () => clearInterval(t)
  }, [fetchAll])

  const cbState = cbData?.state

  if (loading) return <Loading />

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="System Health"
        subtitle="Live status of all microservices"
        action={
          <div className="flex items-center gap-3">
            {lastRefreshed && (
              <span className="text-xs text-gray-500">
                Updated {lastRefreshed.toLocaleTimeString()}
              </span>
            )}
            <button
              className="btn-secondary flex items-center gap-1.5"
              onClick={fetchAll}
              disabled={refreshing}
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        }
      />

      {/* Services grid */}
      <div className="grid grid-cols-2 gap-4">
        {SERVICES.map(s => {
          const h = serviceHealth[s.key] || {}
          const up = h.status === 'UP'
          const comps = h.components || {}
          return (
            <div key={s.key} className="card">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Server size={15} className="text-gray-500" />
                  <span className="text-sm font-medium text-white">{s.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <PulseDot up={up} />
                  <StatusBadge status={up ? 'UP' : 'DOWN'} />
                </div>
              </div>
              <p className="text-xs text-gray-600 mb-3">Port {s.port}</p>
              {up ? (
                <div className="space-y-1">
                  {Object.entries(comps).map(([name, detail]) => (
                    <div key={name} className="flex items-center justify-between text-xs">
                      <span className="text-gray-500 capitalize flex items-center gap-1">
                        {name === 'db' && <Database size={11} />}
                        {name}
                      </span>
                      <span className={detail.status === 'UP' ? 'text-green-400' : 'text-red-400'}>
                        {detail.status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-red-400">Service unavailable</p>
              )}
            </div>
          )
        })}
      </div>

      {/* Circuit Breaker */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <CBIcon state={cbState} />
          <h2 className="text-sm font-semibold text-white">Circuit Breaker — healthEvaluationService</h2>
          {cbState && <StatusBadge status={cbState} />}
        </div>
        {cbData ? (
          <>
            <p className="text-xs text-gray-400 mb-4 italic">
              {CB_EXPLAIN[cbState] || 'Unknown state.'}
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Failure Rate',      value: cbData.failureRate },
                { label: 'Buffered Calls',    value: cbData.bufferedCalls },
                { label: 'Failed Calls',      value: cbData.failedCalls },
                { label: 'Blocked Calls',     value: cbData.notPermittedCalls },
                { label: 'Slow Call Rate',    value: cbData.slowCallRate },
                { label: 'Slow Failed',       value: cbData.slowFailedCalls },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-800/60 rounded-lg p-3">
                  <p className="text-xs text-gray-500">{label}</p>
                  <p className="text-lg font-semibold text-white mt-0.5">{value ?? '—'}</p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-xs text-yellow-400">
            Circuit breaker data unavailable — Deployment Orchestration Service may be down.
          </p>
        )}
      </div>

      {/* RabbitMQ */}
      <div className="card">
        <h2 className="text-sm font-semibold text-white mb-3">RabbitMQ Message Broker</h2>
        <div className="grid grid-cols-3 gap-4 text-xs text-gray-400">
          <div>
            <p className="text-gray-600 mb-0.5">Host</p>
            <p className="text-gray-200 font-mono">rabbitmq</p>
          </div>
          <div>
            <p className="text-gray-600 mb-0.5">AMQP Port</p>
            <p className="text-gray-200 font-mono">5672</p>
          </div>
          <div>
            <p className="text-gray-600 mb-0.5">Management UI</p>
            <a
              href="http://localhost:15672"
              target="_blank"
              rel="noreferrer"
              className="text-blue-400 hover:text-blue-300 font-mono"
            >
              localhost:15672 ↗
            </a>
          </div>
        </div>
        <div className="mt-3 pt-3 border-t border-gray-800 text-xs text-gray-500">
          Exchange: <span className="font-mono text-gray-400">releasepilot.events</span> (topic) ·
          Queue: <span className="font-mono text-gray-400">releasepilot.notifications</span> ·
          Routing: <span className="font-mono text-gray-400">deployment.#</span>
        </div>
      </div>
    </div>
  )
}
