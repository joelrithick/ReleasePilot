import { useState, useEffect } from 'react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { releasesApi, deploymentsApi, notificationsApi } from '../api'
import { KpiCard, Loading, Empty, RolloutBar, StatusBadge, fmtDate } from '../components/ui'

const EVENT_COLORS = {
  DEPLOYMENT_STAGE_ADVANCED: 'bg-blue-500',
  DEPLOYMENT_ROLLED_BACK: 'bg-red-500',
  DEPLOYMENT_COMPLETED: 'bg-green-500',
  DEPLOYMENT_PAUSED: 'bg-yellow-500',
}

const BAR_COLORS = {
  IN_PROGRESS: '#3b82f6',
  PENDING: '#6b7280',
  PAUSED: '#eab308',
  COMPLETED: '#22c55e',
  ROLLED_BACK: '#ef4444',
}

export default function Overview() {
  const [releases, setReleases] = useState([])
  const [deployments, setDeployments] = useState([])
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)

  async function fetchAll() {
    try {
      const [r, d, n] = await Promise.all([
        releasesApi.getAll(),
        deploymentsApi.getAll(),
        notificationsApi.getAll(),
      ])
      setReleases(r.data)
      setDeployments(d.data)
      setNotifications(n.data)
    } catch (_) {
      // best-effort polling
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
    const id = setInterval(fetchAll, 10000)
    return () => clearInterval(id)
  }, [])

  const active = deployments.filter(d =>
    ['IN_PROGRESS', 'PENDING', 'PAUSED'].includes(d.status)
  )
  const completed = deployments.filter(d => d.status === 'COMPLETED').length
  const rolledBack = deployments.filter(d => d.status === 'ROLLED_BACK').length

  const statusCounts = ['IN_PROGRESS', 'PENDING', 'PAUSED', 'COMPLETED', 'ROLLED_BACK'].map(s => ({
    name: s.replace('_', ' '),
    count: deployments.filter(d => d.status === s).length,
    color: BAR_COLORS[s],
  })).filter(s => s.count > 0)

  const recentNotifs = notifications.slice(0, 8)

  if (loading) return <Loading />

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Overview</h1>
        <p className="text-sm text-gray-500 mt-0.5">System-wide deployment status at a glance</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Releases" value={releases.length} sub="all versions" color="blue" />
        <KpiCard label="Active Deployments" value={active.length} sub="in progress / paused" color="blue" />
        <KpiCard label="Successful" value={completed} sub="completed at 100%" color="green" />
        <KpiCard label="Rolled Back" value={rolledBack} sub="auto or manual" color="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Rollouts */}
        <div className="card">
          <h2 className="text-sm font-medium text-gray-300 mb-4">Active Rollouts</h2>
          {active.length === 0 ? (
            <Empty text="No active rollouts." />
          ) : (
            <div className="space-y-4">
              {active.map(dep => (
                <div key={dep.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white font-medium">{dep.releaseName}</span>
                    <StatusBadge status={dep.status} />
                  </div>
                  <RolloutBar pct={dep.currentPercentage} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Deployment Status Chart */}
        <div className="card">
          <h2 className="text-sm font-medium text-gray-300 mb-4">Deployments by Status</h2>
          {statusCounts.length === 0 ? (
            <Empty text="No deployments yet." />
          ) : (
            <div className="flex items-center gap-6">
              {/* Donut */}
              <div className="relative shrink-0" style={{ width: 160, height: 160 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusCounts}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={72}
                      paddingAngle={3}
                      dataKey="count"
                      strokeWidth={0}
                    >
                      {statusCounts.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#0c1726', border: '1px solid rgba(79,142,247,.25)', borderRadius: 8, fontSize: 12 }}
                      labelStyle={{ color: '#e2e8f0' }}
                      itemStyle={{ color: '#94a3b8' }}
                      formatter={(value, name) => [value, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* centre total */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-white">{deployments.length}</span>
                  <span className="text-xs text-gray-500 mt-0.5">total</span>
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-col gap-2.5 flex-1">
                {statusCounts.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-xs text-gray-400 truncate">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-20 h-1.5 rounded-full overflow-hidden bg-gray-800">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${Math.round((s.count / deployments.length) * 100)}%`, background: s.color }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-white w-4 text-right">{s.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <h2 className="text-sm font-medium text-gray-300 mb-4">Recent Activity</h2>
        {recentNotifs.length === 0 ? (
          <Empty text="No events yet." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800">
                <th className="pb-2 pr-4">Event</th>
                <th className="pb-2 pr-4">Deployment</th>
                <th className="pb-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {recentNotifs.map(n => (
                <tr key={n.id} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                  <td className="py-2.5 pr-4">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${EVENT_COLORS[n.eventType] || 'bg-gray-500'}`} />
                      <span className="text-gray-300">{n.eventType.replace(/_/g, ' ')}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-4 text-gray-500 font-mono text-xs">
                    {n.deploymentId ? n.deploymentId.slice(0, 8) : '—'}
                  </td>
                  <td className="py-2.5 text-gray-500 text-xs">{fmtDate(n.receivedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
