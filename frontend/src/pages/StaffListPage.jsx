import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken, getToken } from '../lib/auth'

export default function StaffListPage() {
  const navigate = useNavigate()
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Staff - Face Attendance'
    if (!getToken()) {
      navigate('/admin/login', { replace: true })
      return
    }

    let cancelled = false

    async function loadStaff() {
      setLoading(true)
      setError('')
      try {
        const res = await authFetch('/api/staff')
        if (res.status === 401) {
          navigate('/admin/login', { replace: true })
          return
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          if (!cancelled) setError(data.detail || 'Failed to load staff list.')
        } else if (!cancelled) {
          setStaff(data)
        }
      } catch {
        if (!cancelled) setError('Could not reach the server.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadStaff()
    return () => {
      cancelled = true
    }
  }, [navigate])

  async function handleDelete(member) {
    const confirmed = window.confirm(`Remove ${member.full_name} (${member.staff_code})?`)
    if (!confirmed) return

    try {
      const res = await authFetch(`/api/staff/${member.id}`, { method: 'DELETE' })
      if (res.status === 401) {
        navigate('/admin/login', { replace: true })
        return
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setError(data.detail || 'Could not delete staff member.')
        return
      }
      setStaff((prev) => prev.filter((item) => item.id !== member.id))
    } catch {
      setError('Could not reach the server.')
    }
  }

  function handleLogout() {
    clearToken()
    navigate('/admin/login', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Staff directory</h1>
            <p className="text-sm text-slate-500">Manage enrolled staff and view attendance logs.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Camera home
            </Link>
            <Link
              to="/admin/staff/new"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              + Add staff
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </header>

        <main className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">Loading staff...</p>
          ) : staff.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-500">No staff added yet.</p>
              <Link
                to="/admin/staff/new"
                className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
              >
                Add your first staff member
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-3 pr-4 font-semibold">Staff ID</th>
                    <th className="py-3 pr-4 font-semibold">Name</th>
                    <th className="py-3 pr-4 font-semibold">Face samples</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staff.map((member) => (
                    <tr key={member.id}>
                      <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-slate-800">
                        {member.staff_code}
                      </td>
                      <td className="py-3.5 pr-4 font-medium text-slate-900">{member.full_name}</td>
                      <td className="py-3.5 pr-4 text-slate-600">{member.sample_count} / 5</td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-3">
                          <Link
                            to={`/admin/staff/${member.id}`}
                            className="font-medium text-indigo-600 hover:underline"
                          >
                            Details
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(member)}
                            className="font-medium text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}