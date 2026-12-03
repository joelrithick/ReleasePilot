export function StatusBadge({ status }) {
  const map = {
    HEALTHY: 'badge-green',
    UP: 'badge-green',
    COMPLETED: 'badge-green',
    IN_PROGRESS: 'badge-blue',
    PENDING: 'badge-gray',
    PAUSED: 'badge-yellow',
    UNHEALTHY: 'badge-red',
    DOWN: 'badge-red',
    ROLLED_BACK: 'badge-red',
    OPEN: 'badge-red',
    HALF_OPEN: 'badge-yellow',
    CLOSED: 'badge-green',
    DRAFT: 'badge-gray',
    ACTIVE: 'badge-green',
    DEPRECATED: 'badge-yellow',
    HEALTH_CHECK_UNAVAILABLE: 'badge-yellow',
  }
  return <span className={map[status] || 'badge-gray'}>{status}</span>
}

export function KpiCard({ label, value, sub, color = 'blue' }) {
  const colors = {
    blue: 'text-blue-400',
    green: 'text-green-400',
    red: 'text-red-400',
    yellow: 'text-yellow-400',
    gray: 'text-gray-400',
  }
  return (
    <div className="card">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className={`text-3xl font-bold mt-1 ${colors[color]}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  )
}

export function Loading({ text = 'Loading…' }) {
  return (
    <div className="flex items-center gap-2 text-gray-500 text-sm py-8 justify-center">
      <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      {text}
    </div>
  )
}

export function Empty({ text = 'No data yet.' }) {
  return <p className="text-gray-500 text-sm text-center py-8">{text}</p>
}

export function ErrorMsg({ msg }) {
  return <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-4 py-3">{msg}</p>
}

export function RolloutBar({ pct }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 bg-gray-800 rounded-full h-2">
        <div
          className="h-2 rounded-full bg-blue-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-sm font-medium text-blue-400 w-10 text-right">{pct}%</span>
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="text-xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function fmtDate(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })
}
