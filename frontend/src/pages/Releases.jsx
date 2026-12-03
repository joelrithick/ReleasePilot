import { useState, useEffect } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { releasesApi } from '../api'
import { StatusBadge, Loading, Empty, ErrorMsg, PageHeader, fmtDate } from '../components/ui'

export default function Releases() {
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ name: '', version: '', description: '' })
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    try {
      const res = await releasesApi.getAll()
      setReleases(res.data)
      setError('')
    } catch (e) {
      setError('Failed to load releases: ' + (e.response?.data?.message || e.message))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  async function handleCreate(e) {
    e.preventDefault()
    if (!form.name.trim() || !form.version.trim()) {
      setFormError('Name and version are required.')
      return
    }
    setSubmitting(true)
    setFormError('')
    try {
      await releasesApi.create(form)
      setForm({ name: '', version: '', description: '' })
      setShowForm(false)
      load()
    } catch (e) {
      setFormError(e.response?.data?.message || 'Failed to create release.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete release "${name}"? This cannot be undone.`)) return
    try {
      await releasesApi.delete(id)
      load()
    } catch (e) {
      alert('Delete failed: ' + (e.response?.data?.message || e.message))
    }
  }

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        title="Releases"
        subtitle="Manage software release versions"
        action={
          <button className="btn-primary flex items-center gap-1.5" onClick={() => setShowForm(v => !v)}>
            <Plus size={15} />
            New Release
          </button>
        }
      />

      {error && <ErrorMsg msg={error} />}

      {showForm && (
        <div className="card max-w-lg">
          <h2 className="text-sm font-medium text-gray-300 mb-4">Create New Release</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Application Name *</label>
              <input
                className="input"
                placeholder="e.g. payment-service"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Version *</label>
              <input
                className="input"
                placeholder="e.g. 2.1.0"
                value={form.version}
                onChange={e => setForm(f => ({ ...f, version: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Description</label>
              <input
                className="input"
                placeholder="Optional notes"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              />
            </div>
            {formError && <ErrorMsg msg={formError} />}
            <div className="flex gap-2 pt-1">
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Creating…' : 'Create Release'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => { setShowForm(false); setFormError('') }}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <Loading />
        ) : releases.length === 0 ? (
          <div className="p-6"><Empty text="No releases yet. Create one above." /></div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-800 bg-gray-900/80">
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Version</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {releases.map(r => (
                <tr key={r.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-5 py-3 text-white font-medium">{r.name}</td>
                  <td className="px-5 py-3 text-gray-300 font-mono text-xs">{r.version}</td>
                  <td className="px-5 py-3"><StatusBadge status={r.status || 'DRAFT'} /></td>
                  <td className="px-5 py-3 text-gray-500 text-xs">{fmtDate(r.createdAt)}</td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => handleDelete(r.id, r.name)}
                      className="text-red-500 hover:text-red-400 transition-colors p-1 rounded hover:bg-red-900/20"
                      title="Delete release"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
