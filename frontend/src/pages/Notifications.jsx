import { useState, useEffect, useCallback } from 'react'
import { notificationsApi } from '../api'
import { StatusBadge, Loading, Empty, ErrorMsg, PageHeader } from '../components/ui'
import { Bell } from 'lucide-react'

function timeAgo(ts) {
  if (!ts) return '—'
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

const DOT_COLOR = {
  DEPLOYMENT_STAGE_ADVANCED: 'bg-blue-500',
  DEPLOYMENT_ROLLED_BACK: 'bg-red-500',
  DEPLOYMENT_COMPLETED: 'bg-green-500',
  DEPLOYMENT_PAUSED: 'bg-yellow-500',
}

const FILTERS = ['All', 'Unread', 'Stage Advanced', 'Rolled Back', 'Completed']
const FILTER_MAP = {
  'All': null,
  'Unread': n => !n.read,
  'Stage Advanced': n => n.eventType === 'DEPLOYMENT_STAGE_ADVANCED',
  'Rolled Back': n => n.eventType === 'DEPLOYMENT_ROLLED_BACK',
  'Completed': n => n.eventType === 'DEPLOYMENT_COMPLETED',
}

export default function Notifications() {
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('All')
  const [markingAll, setMarkingAll] = useState(false)

  const fetchAll = useCallback(async () => {
    try {
      const res = await notificationsApi.getAll()
      setNotifications(res.data)
      setError(null)
    } catch {
      setError('Failed to load notifications.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAll()
    const t = setInterval(fetchAll, 5000)
    return () => clearInterval(t)
  }, [fetchAll])

  const handleMarkRead = async (id) => {
    try {
      await notificationsApi.markRead(id)
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    } catch { /* silent */ }
  }

  const handleMarkAllRead = async () => {
    setMarkingAll(true)
    try {
      await notificationsApi.markAllRead()
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch {
      setError('Failed to mark all read.')
    } finally {
      setMarkingAll(false)
    }
  }

  const unreadCount = notifications.filter(n => !n.read).length

  const filterFn = FILTER_MAP[filter]
  const visible = filterFn ? notifications.filter(filterFn) : notifications

  if (loading) return <Loading />

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            Notifications
            {unreadCount > 0 && (
              <span className="bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </span>
        }
        subtitle="RabbitMQ-driven deployment events"
        action={
          unreadCount > 0 && (
            <button
              className="btn-secondary"
              onClick={handleMarkAllRead}
              disabled={markingAll}
            >
              {markingAll ? 'Marking…' : 'Mark All Read'}
            </button>
          )
        }
      />

      {error && <ErrorMsg msg={error} />}

      {/* Filter tabs */}
      <div className="flex gap-1 border-b border-gray-800 pb-0">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-2 text-xs font-medium rounded-t-lg transition-colors ${
              filter === f
                ? 'bg-gray-800 text-white border border-b-0 border-gray-700'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {f}
            {f === 'Unread' && unreadCount > 0 && (
              <span className="ml-1.5 bg-blue-600 text-white text-xs px-1.5 py-0.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Empty text="No notifications yet. Run a deployment to see events." />
      ) : (
        <div className="space-y-2">
          {visible.map(n => (
            <div
              key={n.id}
              className={`flex items-start gap-3 p-4 rounded-xl border transition-all group ${
                !n.read
                  ? 'bg-gray-800/80 border-gray-700'
                  : 'bg-gray-900/40 border-gray-800/50 opacity-70'
              }`}
            >
              <div className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${DOT_COLOR[n.eventType] || 'bg-gray-500'}`} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={n.eventType} />
                  <span className="text-xs text-gray-500 font-mono">
                    {n.deploymentId ? n.deploymentId.slice(0, 8) : '—'}…
                  </span>
                </div>
                <p className="text-sm text-gray-200 mt-1 leading-relaxed">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="text-xs text-gray-500 cursor-default"
                  title={n.receivedAt ? new Date(n.receivedAt).toLocaleString() : ''}
                >
                  {timeAgo(n.receivedAt)}
                </span>
                {!n.read && (
                  <button
                    className="text-xs text-blue-400 hover:text-blue-300 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => handleMarkRead(n.id)}
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
