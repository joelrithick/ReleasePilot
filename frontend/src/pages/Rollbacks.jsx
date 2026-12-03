import { useState, useEffect, useCallback } from 'react'
import { deploymentsApi } from '../api'
import { StatusBadge, KpiCard, Loading, Empty, ErrorMsg, PageHeader, fmtDate } from '../components/ui'
import { RotateCcw } from 'lucide-react'

export default function Rollbacks() {
  const [deployments, setDeployments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionLoading, setActionLoading] = useState(null)
  const [confirmId, setConfirmId] = useState(null)

  const fetchAll = useCallback(async () => {
    try {
      const res = await deploymentsApi.getAll()
      setDeployments(res.data)
      setError(null)
    } catch {
      setError('Failed to load deployments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
    const t = setInterval(fetchAll, 10000)
    return () => clearInterval(t)
  }, [fetchAll])

  const handleRollback = async (id) => {
    setActionLoading(id)
    try {
      await deploymentsApi.rollback(id)
      await fetchAll()
    } catch {
      setError('Rollback failed.')
    } finally {
      setActionLoading(null)
      setConfirmId(null)
    }
  }

  const rolledBack = deployments.filter(d => d.status === 'ROLLED_BACK')
  const active = deployments.filter(d => ['IN_PROGRESS', 'PENDING', 'PAUSED'].includes(d.status))
  const inProgress = deployments.filter(d => ['IN_PROGRESS', 'PENDING', 'PAUSED'].includes(d.status))

  if (loading) return <Loading />

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <PageHeader
        title="Rollback Management"
        subtitle="Automatic and manual deployment rollbacks"
      />

      {error && <ErrorMsg msg={error} />}

      <div className="grid grid-cols-2 gap-4">
        <KpiCard label="Total Rolled Back" value={rolledBack.length} color="red" sub="all time" />
        <KpiCard label="Currently Active" value={inProgress.length} color="blue" sub="in progress / pending / paused" />
      </div>

      {/* Automatic Rollbacks */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-300 mb-4 flex items-center gap-2">
          <RotateCcw size={15} className="text-red-400" />
          Automatic Rollbacks
        </h2>
        {rolledBack.length === 0 ? (
          <Empty text="No rollbacks recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-800">
                  <th className="pb-2 pr-4">Release</th>
                  <th className="pb-2 pr-4">Rollback</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Reason</th>
                  <th className="pb-2">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {rolledBack.map(d => (
                  <tr key={d.id} className="text-gray-300">
                    <td className="py-3 pr-4 font-medium text-white">{d.releaseName}</td>
                    <td className="py-3 pr-4 text-gray-400">→ 0%</td>
                    <td className="py-3 pr-4"><StatusBadge status={d.status} /></td>
                    <td className="py-3 pr-4 text-xs text-gray-500">{d.rollbackReason || '—'}</td>
                    <td className="py-3 text-xs text-gray-500">{fmtDate(d.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Manual Rollback */}
      <div className="card">
        <h2 className="text-sm font-semibold text-gray-300 mb-4">Manual Rollback</h2>
        <p className="text-xs text-gray-500 mb-4">Force rollback an active deployment to 0% traffic immediately.</p>
        {active.length === 0 ? (
          <Empty text="No active deployments to roll back." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-800">
                  <th className="pb-2 pr-4">Release</th>
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Rollout %</th>
                  <th className="pb-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {active.map(d => (
                  <tr key={d.id} className="text-gray-300">
                    <td className="py-3 pr-4 font-medium text-white">{d.releaseName}</td>
                    <td className="py-3 pr-4"><StatusBadge status={d.status} /></td>
                    <td className="py-3 pr-4 text-blue-400 font-medium">{d.currentPercentage}%</td>
                    <td className="py-3">
                      {confirmId === d.id ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-yellow-400">Rollback {d.releaseName}?</span>
                          <button
                            className="btn-danger text-xs px-2 py-1"
                            disabled={actionLoading === d.id}
                            onClick={() => handleRollback(d.id)}
                          >
                            {actionLoading === d.id ? '…' : 'Confirm'}
                          </button>
                          <button className="btn-secondary text-xs px-2 py-1" onClick={() => setConfirmId(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn-danger text-xs px-2 py-1"
                          onClick={() => setConfirmId(d.id)}
                        >
                          Rollback
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
