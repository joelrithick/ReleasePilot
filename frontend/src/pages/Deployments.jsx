import { useState, useEffect, useCallback } from 'react'
import { deploymentsApi, releasesApi } from '../api'
import { StatusBadge, Loading, Empty, ErrorMsg, RolloutBar, PageHeader, fmtDate } from '../components/ui'
import { X, ChevronRight, CheckCircle2, Circle } from 'lucide-react'

const STAGES = [0, 10, 25, 50, 100]

function StageIndicator({ currentPct, status }) {
  return (
    <div className="flex items-center gap-0 mb-6">
      {STAGES.map((pct, i) => {
        const done = currentPct > pct || (currentPct === 100 && pct === 100)
        const active = currentPct === pct
        const isRolledBack = status === 'ROLLED_BACK'
        return (
          <div key={pct} className="flex items-center">
            {i > 0 && (
              <div className={`h-0.5 w-10 ${done && !isRolledBack ? 'bg-green-500' : 'bg-gray-700'}`} />
            )}
            <div className="flex flex-col items-center gap-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors
                ${isRolledBack && active ? 'border-red-500 bg-red-900/30 text-red-400' :
                  done && !isRolledBack ? 'border-green-500 bg-green-900/30 text-green-400' :
                  active ? 'border-blue-500 bg-blue-900/30 text-blue-400' :
                  'border-gray-700 bg-gray-800 text-gray-500'}`}>
                {done && !isRolledBack && !active ? <CheckCircle2 size={14} /> : pct === 0 ? '0' : pct}
              </div>
              <span className="text-xs text-gray-500">{pct}%</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function Deployments() {
  const [deployments, setDeployments] = useState([])
  const [releases, setReleases] = useState([])
  const [selected, setSelected] = useState(null)
  const [stages, setStages] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [releaseId, setReleaseId] = useState('')
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(null)
  const [actionError, setActionError] = useState(null)

  const fetchDeployments = useCallback(async () => {
    try {
      const res = await deploymentsApi.getAll()
      setDeployments(res.data)
      setError(null)
    } catch {
      setError('Failed to load deployments')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchDeployments()
    releasesApi.getAll().then(r => setReleases(r.data)).catch(() => {})
    const id = setInterval(fetchDeployments, 8000)
    return () => clearInterval(id)
  }, [fetchDeployments])

  const fetchStages = useCallback(async (depId) => {
    try {
      const res = await deploymentsApi.getStages(depId)
      setStages(res.data)
    } catch {
      setStages([])
    }
  }, [])

  const selectDeployment = (dep) => {
    setSelected(dep)
    fetchStages(dep.id)
    setActionError(null)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!releaseId) return
    setActionLoading(true)
    try {
      await deploymentsApi.create(releaseId)
      setShowCreate(false)
      setReleaseId('')
      await fetchDeployments()
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to create deployment')
    } finally {
      setActionLoading(false)
    }
  }

  const handleAdvance = async (depId) => {
    setActionLoading(true)
    setActionError(null)
    try {
      await deploymentsApi.advance(depId)
      await fetchDeployments()
      const updated = (await deploymentsApi.getById(depId)).data
      setSelected(updated)
      await fetchStages(depId)
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to advance deployment')
    } finally {
      setActionLoading(false)
    }
  }

  const handleRollback = async (depId) => {
    if (!confirm('Are you sure you want to manually roll back this deployment?')) return
    setActionLoading(true)
    setActionError(null)
    try {
      await deploymentsApi.rollback(depId)
      await fetchDeployments()
      const updated = (await deploymentsApi.getById(depId)).data
      setSelected(updated)
      await fetchStages(depId)
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to rollback deployment')
    } finally {
      setActionLoading(false)
    }
  }

  const canAdvance = (s) => ['IN_PROGRESS', 'PENDING', 'PAUSED'].includes(s)
  const canRollback = (s) => ['IN_PROGRESS', 'PENDING'].includes(s)

  return (
    <div>
      <PageHeader
        title="Deployments"
        subtitle="Manage and advance progressive rollouts"
        action={
          <button className="btn-primary" onClick={() => { setShowCreate(!showCreate); setActionError(null) }}>
            + New Deployment
          </button>
        }
      />

      {showCreate && (
        <div className="card mb-6">
          <h2 className="text-sm font-medium text-white mb-4">Create Deployment</h2>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 max-w-md">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Select Release</label>
              <select
                className="input"
                value={releaseId}
                onChange={e => setReleaseId(e.target.value)}
                required
              >
                <option value="">— choose a release —</option>
                {releases.map(r => (
                  <option key={r.id} value={r.id}>{r.name} v{r.version}</option>
                ))}
              </select>
            </div>
            {actionError && <ErrorMsg msg={actionError} />}
            <div className="flex gap-2">
              <button type="submit" className="btn-primary" disabled={actionLoading}>
                {actionLoading ? 'Creating…' : 'Create'}
              </button>
              <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {error && <ErrorMsg msg={error} />}

      <div className="card mb-6">
        {loading ? <Loading /> : deployments.length === 0 ? <Empty text="No deployments yet." /> : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
                <th className="pb-3 pr-4">Release</th>
                <th className="pb-3 pr-4">Status</th>
                <th className="pb-3 pr-4 w-40">Rollout</th>
                <th className="pb-3 pr-4">Created</th>
                <th className="pb-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800">
              {deployments.map(dep => (
                <tr key={dep.id} className={`${selected?.id === dep.id ? 'bg-blue-900/10' : ''}`}>
                  <td className="py-3 pr-4 text-white font-medium">{dep.releaseName}</td>
                  <td className="py-3 pr-4"><StatusBadge status={dep.status} /></td>
                  <td className="py-3 pr-4"><RolloutBar pct={dep.currentPercentage} /></td>
                  <td className="py-3 pr-4 text-gray-400">{fmtDate(dep.createdAt)}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button className="btn-secondary text-xs py-1 px-2" onClick={() => selectDeployment(dep)}>
                        View
                      </button>
                      {canAdvance(dep.status) && (
                        <button className="btn-primary text-xs py-1 px-2" onClick={() => handleAdvance(dep.id)} disabled={actionLoading}>
                          Advance
                        </button>
                      )}
                      {canRollback(dep.status) && (
                        <button className="btn-danger text-xs py-1 px-2" onClick={() => handleRollback(dep.id)} disabled={actionLoading}>
                          Rollback
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="card">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-white">{selected.releaseName}</h2>
              <p className="text-xs text-gray-500 mt-0.5">ID: {selected.id}</p>
            </div>
            <button onClick={() => setSelected(null)} className="text-gray-500 hover:text-gray-300">
              <X size={18} />
            </button>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <StatusBadge status={selected.status} />
            <span className="text-sm text-gray-400">{selected.currentPercentage}% rolled out</span>
          </div>

          <StageIndicator currentPct={selected.currentPercentage} status={selected.status} />

          <div className="mb-4">
            <RolloutBar pct={selected.currentPercentage} />
          </div>

          {actionError && <div className="mb-4"><ErrorMsg msg={actionError} /></div>}

          <div className="flex gap-2 mb-6">
            {canAdvance(selected.status) && (
              <button className="btn-primary" onClick={() => handleAdvance(selected.id)} disabled={actionLoading}>
                {actionLoading ? 'Working…' : 'Advance Stage'}
              </button>
            )}
            {canRollback(selected.status) && (
              <button className="btn-danger" onClick={() => handleRollback(selected.id)} disabled={actionLoading}>
                Manual Rollback
              </button>
            )}
          </div>

          <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-3">Stage History</h3>
          {stages.length === 0 ? <Empty text="No stages recorded yet." /> : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
                  <th className="pb-2 pr-4">#</th>
                  <th className="pb-2 pr-4">Pct</th>
                  <th className="pb-2 pr-4">Health</th>
                  <th className="pb-2 pr-4">Action</th>
                  <th className="pb-2 pr-4">Reason</th>
                  <th className="pb-2">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {stages.map(s => (
                  <tr key={s.id}>
                    <td className="py-2 pr-4 text-gray-400">{s.stageNumber}</td>
                    <td className="py-2 pr-4 text-blue-400 font-medium">{s.percentage}%</td>
                    <td className="py-2 pr-4"><StatusBadge status={s.healthStatus} /></td>
                    <td className="py-2 pr-4 text-gray-300">{s.action}</td>
                    <td className="py-2 pr-4 text-gray-500">{s.reason || '—'}</td>
                    <td className="py-2 text-gray-400">{fmtDate(s.executedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
