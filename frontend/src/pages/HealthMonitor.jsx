import { useState, useEffect } from 'react'
import { healthApi } from '../api'
import { StatusBadge, Loading, Empty, ErrorMsg, PageHeader, fmtDate } from '../components/ui'

export default function HealthMonitor() {
  const [thresholds, setThresholds] = useState({ maxErrorRate: 5.0, maxLatencyMs: 2000 })
  const [editThresholds, setEditThresholds] = useState(false)
  const [tForm, setTForm] = useState({ maxErrorRate: '', maxLatencyMs: '' })
  const [allMetrics, setAllMetrics] = useState([])
  const [injectForm, setInjectForm] = useState({ deploymentId: '', errorRate: '', avgLatencyMs: '' })
  const [injectMsg, setInjectMsg] = useState('')
  const [injectError, setInjectError] = useState('')
  const [evalId, setEvalId] = useState('')
  const [evalResult, setEvalResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    try {
      const [t, m] = await Promise.all([
        healthApi.getThresholds(),
        healthApi.getAllMetrics(),
      ])
      setThresholds(t.data)
      setAllMetrics(m.data)
      setError('')
    } catch {
      setError('Failed to load health data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [])

  async function saveThresholds() {
    try {
      const res = await healthApi.updateThresholds({
        maxErrorRate: parseFloat(tForm.maxErrorRate),
        maxLatencyMs: parseInt(tForm.maxLatencyMs),
      })
      setThresholds(res.data)
      setEditThresholds(false)
    } catch {
      setError('Failed to update thresholds')
    }
  }

  async function injectMetrics(e) {
    e.preventDefault()
    setInjectMsg('')
    setInjectError('')
    try {
      await healthApi.ingestMetrics(
        injectForm.deploymentId,
        parseFloat(injectForm.errorRate),
        parseInt(injectForm.avgLatencyMs)
      )
      setInjectMsg(`Metrics injected for ${injectForm.deploymentId}`)
      load()
    } catch {
      setInjectError('Failed to inject metrics')
    }
  }

  async function evaluate() {
    if (!evalId.trim()) return
    try {
      const res = await healthApi.evaluate(evalId)
      setEvalResult(res.data)
    } catch {
      setEvalResult({ status: 'ERROR', reason: 'Could not evaluate' })
    }
  }

  function setPreset(type) {
    if (type === 'healthy') setInjectForm({ ...injectForm, errorRate: '0.5', avgLatencyMs: '150' })
    else setInjectForm({ ...injectForm, errorRate: '8.5', avgLatencyMs: '3200' })
  }

  const isUnhealthy = (m) =>
    parseFloat(m.errorRate) > thresholds.maxErrorRate || m.avgLatencyMs > thresholds.maxLatencyMs

  if (loading) return <Loading />

  return (
    <div className="space-y-6">
      <PageHeader title="Health Monitor" subtitle="Inject and evaluate simulated deployment metrics" />
      {error && <ErrorMsg msg={error} />}

      {/* Thresholds */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-medium text-white">Health Thresholds</h2>
          {!editThresholds && (
            <button className="btn-secondary text-xs" onClick={() => { setEditThresholds(true); setTForm({ maxErrorRate: thresholds.maxErrorRate, maxLatencyMs: thresholds.maxLatencyMs }) }}>
              Edit
            </button>
          )}
        </div>
        {editThresholds ? (
          <div className="flex gap-3 items-end">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Max Error Rate (%)</label>
              <input className="input w-32" type="number" step="0.1" value={tForm.maxErrorRate} onChange={e => setTForm({ ...tForm, maxErrorRate: e.target.value })} />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Max Latency (ms)</label>
              <input className="input w-32" type="number" value={tForm.maxLatencyMs} onChange={e => setTForm({ ...tForm, maxLatencyMs: e.target.value })} />
            </div>
            <button className="btn-primary" onClick={saveThresholds}>Save</button>
            <button className="btn-secondary" onClick={() => setEditThresholds(false)}>Cancel</button>
          </div>
        ) : (
          <div className="flex gap-8">
            <div>
              <p className="text-xs text-gray-500">Max Error Rate</p>
              <p className="text-2xl font-bold text-yellow-400">{thresholds.maxErrorRate}%</p>
            </div>
            <div>
              <p className="text-xs text-gray-500">Max Latency</p>
              <p className="text-2xl font-bold text-yellow-400">{thresholds.maxLatencyMs} ms</p>
            </div>
          </div>
        )}
      </div>

      {/* Inject metrics */}
      <div className="card">
        <div className="flex items-center gap-2 mb-3">
          <h2 className="font-medium text-white">Inject Simulated Metrics</h2>
          <span className="text-xs bg-orange-900/40 text-orange-400 border border-orange-800 px-2 py-0.5 rounded-full">SIMULATED — not real infrastructure traffic</span>
        </div>
        <form onSubmit={injectMetrics} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Deployment ID</label>
              <input className="input" value={injectForm.deploymentId} onChange={e => setInjectForm({ ...injectForm, deploymentId: e.target.value })} placeholder="UUID or custom ID" required />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Error Rate (%)</label>
              <input className="input" type="number" step="0.1" value={injectForm.errorRate} onChange={e => setInjectForm({ ...injectForm, errorRate: e.target.value })} placeholder="0.5" required />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Avg Latency (ms)</label>
              <input className="input" type="number" value={injectForm.avgLatencyMs} onChange={e => setInjectForm({ ...injectForm, avgLatencyMs: e.target.value })} placeholder="150" required />
            </div>
          </div>
          <div className="flex gap-2 items-center">
            <button type="button" className="btn-secondary text-xs" onClick={() => setPreset('healthy')}>Preset: Healthy (0.5% / 150ms)</button>
            <button type="button" className="btn-secondary text-xs" onClick={() => setPreset('unhealthy')}>Preset: Unhealthy (8.5% / 3200ms)</button>
            <button type="submit" className="btn-primary ml-auto">Inject Metrics</button>
          </div>
          {injectMsg && <p className="text-green-400 text-sm">{injectMsg}</p>}
          {injectError && <ErrorMsg msg={injectError} />}
        </form>
      </div>

      {/* Evaluate */}
      <div className="card">
        <h2 className="font-medium text-white mb-3">Evaluate Deployment Health</h2>
        <div className="flex gap-2">
          <input className="input" value={evalId} onChange={e => setEvalId(e.target.value)} placeholder="Enter Deployment ID" />
          <button className="btn-primary whitespace-nowrap" onClick={evaluate}>Evaluate</button>
        </div>
        {evalResult && (
          <div className={`mt-4 rounded-lg p-4 border ${
            evalResult.status === 'HEALTHY' ? 'bg-green-900/20 border-green-800' :
            evalResult.status === 'UNHEALTHY' ? 'bg-red-900/20 border-red-800' :
            'bg-yellow-900/20 border-yellow-800'
          }`}>
            <div className="flex items-center gap-3 mb-2">
              <StatusBadge status={evalResult.status} />
              {evalResult.reason && <span className="text-sm text-gray-400">{evalResult.reason}</span>}
            </div>
            <div className="grid grid-cols-4 gap-4 text-sm">
              <div><p className="text-gray-500 text-xs">Error Rate</p><p className="font-mono">{evalResult.errorRate}%</p></div>
              <div><p className="text-gray-500 text-xs">Avg Latency</p><p className="font-mono">{evalResult.avgLatencyMs} ms</p></div>
              <div><p className="text-gray-500 text-xs">Max Error Rate</p><p className="font-mono">{evalResult.maxErrorRate}%</p></div>
              <div><p className="text-gray-500 text-xs">Max Latency</p><p className="font-mono">{evalResult.maxLatencyMs} ms</p></div>
            </div>
          </div>
        )}
      </div>

      {/* Recent metrics */}
      <div className="card">
        <h2 className="font-medium text-white mb-3">Recent Metrics</h2>
        {allMetrics.length === 0 ? <Empty text="No metrics yet." /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 border-b border-gray-800">
                <th className="text-left pb-2">Deployment ID</th>
                <th className="text-left pb-2">Error Rate</th>
                <th className="text-left pb-2">Latency (ms)</th>
                <th className="text-left pb-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {allMetrics.slice(0, 20).map(m => (
                <tr key={m.id} className={`border-b border-gray-800/50 ${isUnhealthy(m) ? 'text-red-400' : 'text-green-400'}`}>
                  <td className="py-2 font-mono text-xs">{m.deploymentId?.slice(0, 8)}…</td>
                  <td className="py-2">{m.errorRate}%</td>
                  <td className="py-2">{m.avgLatencyMs}</td>
                  <td className="py-2 text-gray-500">{fmtDate(m.recordedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
