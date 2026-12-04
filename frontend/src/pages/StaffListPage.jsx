import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { authFetch, clearToken, getToken } from '../lib/auth'

export default function StaffListPage() {
  const navigate = useNavigate()
  const [staff, setStaff] = useState([])
  const [search, setSearch] = useState('')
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

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return staff
    return staff.filter(
      (member) =>
        member.full_name.toLowerCase().includes(q) ||
        member.staff_code.toLowerCase().includes(q),
    )
  }, [staff, search])

  const totalSamples = useMemo(
    () => staff.reduce((acc, member) => acc + (member.sample_count || 0), 0),
    [staff],
  )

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
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/40 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/90">
          <div>
            <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200/70">
              Admin Portal
            </span>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              Staff directory
            </h1>
            <p className="text-sm text-slate-500">
              Enroll staff vectors, inspect daily attendance, and manage records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Camera home
            </Link>
            <Link
              to="/admin/staff/new"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
            >
              + Add staff
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/90">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Enrolled staff
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{staff.length}</p>
          </div>
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/90">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total face vectors
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{totalSamples}</p>
          </div>
        </div>

        <main className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/90">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-base font-bold text-slate-900">Staff members</h2>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or Staff ID..."
              aria-label="Search staff"
              className="w-full rounded-lg border border-slate-300 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 sm:w-64"
            />
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-500">Loading staff...</p>
          ) : filteredStaff.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                {staff.length === 0
                  ? 'No staff members enrolled yet.'
                  : 'No matching staff found for your search.'}
              </p>
              {staff.length === 0 && (
                <Link
                  to="/admin/staff/new"
                  className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
                >
                  + Add your first staff member
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
                    <th className="py-3 pr-4 font-semibold">Staff ID</th>
                    <th className="py-3 pr-4 font-semibold">Name</th>
                    <th className="py-3 pr-4 font-semibold">Samples</th>
                    <th className="py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStaff.map((member) => (
                    <tr key={member.id} className="transition hover:bg-slate-50/80">
                      <td className="py-3.5 pr-4">
                        <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-800">
                          {member.staff_code}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-slate-900">
                        {member.full_name}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            member.sample_count >= 5
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                          }`}
                        >
                          {member.sample_count} / 5
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/admin/staff/${member.id}`}
                            className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                          >
                            Details
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(member)}
                            className="rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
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