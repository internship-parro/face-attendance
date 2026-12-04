import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { authFetch, getToken } from '../lib/auth'
import { formatDateTime, formatTimeOnly } from '../lib/formatTime'

export default function StaffDetailPage() {
  const { staffId } = useParams()
  const navigate = useNavigate()

  const [details, setDetails] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedDays, setExpandedDays] = useState({})

  useEffect(() => {
    document.title = 'Staff Details - Face Attendance'
    if (!getToken()) {
      navigate('/admin/login', { replace: true })
      return
    }

    let cancelled = false

    async function loadDetails() {
      setLoading(true)
      setError('')
      try {
        const res = await authFetch(`/api/staff/${staffId}`)
        if (res.status === 401) {
          navigate('/admin/login', { replace: true })
          return
        }
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          if (!cancelled) setError(data.detail || 'Could not load staff details.')
        } else if (!cancelled) {
          setDetails(data)
          document.title = `${data.full_name} - Face Attendance`
        }
      } catch {
        if (!cancelled) setError('Could not reach the server.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadDetails()
    return () => {
      cancelled = true
    }
  }, [staffId, navigate])

  function toggleDayExpanded(dayKey) {
    setExpandedDays((prev) => ({
      ...prev,
      [dayKey]: !prev[dayKey],
    }))
  }

  return (
    <div className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
          <div>
            <p className="font-mono text-xs font-semibold text-indigo-600">
              {details ? details.staff_code : `Staff #${staffId}`}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold text-slate-900">
              {details ? details.full_name : 'Staff details'}
            </h1>
            {details && (
              <p className="mt-1 text-xs text-slate-500">
                Enrolled samples: {details.sample_count} · Joined {formatDateTime(details.created_at)}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Camera home
            </Link>
            <Link
              to="/admin/staff"
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to staff
            </Link>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200">
            Loading attendance history...
          </div>
        ) : !details ? null : details.days.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
            <p className="text-sm font-medium text-slate-600">No attendance logs recorded yet.</p>
            <p className="mt-1 text-xs text-slate-400">
              When this staff member is recognized on the home camera, daily logs will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {details.days.map((dayItem) => {
              const allTimes = dayItem.timestamps || []
              const intermediateCount = Math.max(0, allTimes.length - 2)
              const isExpanded = Boolean(expandedDays[dayItem.date])

              // When collapsed, show first login and last logout (if distinct)
              const visibleItems = isExpanded
                ? allTimes.map((ts, index) => ({ ts, index }))
                : allTimes.length > 1
                  ? [
                      { ts: allTimes[0], index: 0 },
                      { ts: allTimes[allTimes.length - 1], index: allTimes.length - 1 },
                    ]
                  : allTimes.map((ts, index) => ({ ts, index }))

              return (
                <section
                  key={dayItem.date}
                  aria-label={`Attendance for ${dayItem.date}`}
                  className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <h2 className="text-lg font-bold text-slate-900">{dayItem.date}</h2>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      {dayItem.visit_count} {dayItem.visit_count === 1 ? 'detection' : 'detections'}
                    </span>
                  </div>

                  <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl bg-emerald-50/70 p-4 ring-1 ring-emerald-200/70">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                        First login
                      </dt>
                      <dd className="mt-1 font-mono text-base font-bold text-slate-900">
                        {formatTimeOnly(dayItem.login_at)}
                      </dd>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Last logout
                      </dt>
                      <dd className="mt-1 font-mono text-base font-bold text-slate-900">
                        {dayItem.logout_at ? (
                          formatTimeOnly(dayItem.logout_at)
                        ) : (
                          <span className="font-sans text-sm font-medium text-amber-700">
                            No logout yet (seen once)
                          </span>
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {isExpanded
                          ? `All detections (${allTimes.length})`
                          : `Key detections (${visibleItems.length} of ${allTimes.length})`}
                      </h3>

                      {intermediateCount > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleDayExpanded(dayItem.date)}
                          className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          {isExpanded
                            ? 'Hide intermediate detections'
                            : `Show ${intermediateCount} intermediate ${
                                intermediateCount === 1 ? 'detection' : 'detections'
                              }`}
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {visibleItems.map(({ ts, index }) => {
                        const isFirst = index === 0
                        const isLast = allTimes.length > 1 && index === allTimes.length - 1
                        const badgeClass = isFirst
                          ? 'bg-emerald-100 text-emerald-800 ring-emerald-300'
                          : isLast
                            ? 'bg-indigo-100 text-indigo-800 ring-indigo-300'
                            : 'bg-slate-100 text-slate-700 ring-slate-200'

                        return (
                          <span
                            key={`${ts}-${index}`}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs font-medium ring-1 ${badgeClass}`}
                          >
                            {formatTimeOnly(ts)}
                            {isFirst && <span className="font-sans text-[11px]">· Login</span>}
                            {isLast && <span className="font-sans text-[11px]">· Logout</span>}
                          </span>
                        )
                      })}
                    </div>

                    {!isExpanded && intermediateCount > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        {intermediateCount} intermediate{' '}
                        {intermediateCount === 1 ? 'detection' : 'detections'} hidden for a cleaner
                        view.
                      </p>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}