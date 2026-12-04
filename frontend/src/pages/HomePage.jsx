import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CameraView from '../components/CameraView'
import { formatDateTime, formatTimeOnly } from '../lib/formatTime'

const NO_MATCH_RETRY_MS = 1800

function AdminIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  )
}

export default function HomePage() {
  const [latestMatch, setLatestMatch] = useState(null)
  const [history, setHistory] = useState([])
  const [statusNote, setStatusNote] = useState('Position a face in frame to log attendance.')
  const [networkError, setNetworkError] = useState('')
  const [isChecking, setIsChecking] = useState(false)

  const inFlightRef = useRef(false)
  const lastNoMatchAtRef = useRef(0)
  const lastRecordedKeyRef = useRef('')

  useEffect(() => {
    document.title = 'Face Attendance'
  }, [])

  const handleAnalysisChange = useCallback(async (analysis) => {
    const descriptor = analysis?.descriptor
    if (!Array.isArray(descriptor) || descriptor.length !== 128) {
      return
    }

    if (inFlightRef.current) {
      return
    }

    const now = Date.now()
    if (now - lastNoMatchAtRef.current < NO_MATCH_RETRY_MS) {
      return
    }

    inFlightRef.current = true
    setIsChecking(true)
    try {
      const res = await fetch('/api/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ embedding: descriptor }),
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        setNetworkError(errData.detail || 'Recognition service returned an error.')
        lastNoMatchAtRef.current = Date.now()
        return
      }

      const data = await res.json()
      setNetworkError('')

      if (!data.matched) {
        lastNoMatchAtRef.current = Date.now()
        setStatusNote('Face detected — not matching an enrolled staff profile.')
        return
      }

      const eventKey = `${data.staff_code}|${data.logged_at}|${data.cooldown_skipped}`
      if (eventKey === lastRecordedKeyRef.current) {
        return
      }
      lastRecordedKeyRef.current = eventKey

      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        staff_code: data.staff_code,
        full_name: data.full_name,
        logged_at: data.logged_at,
        distance: data.distance,
        cooldown_skipped: Boolean(data.cooldown_skipped),
      }

      setLatestMatch(entry)
      setStatusNote(
        data.cooldown_skipped
          ? 'Already logged within the active cooldown window.'
          : 'Attendance timestamp saved.',
      )

      setHistory((prev) => {
        const top = prev[0]
        if (
          top &&
          top.staff_code === entry.staff_code &&
          top.logged_at === entry.logged_at
        ) {
          return prev
        }
        return [entry, ...prev].slice(0, 12)
      })
    } catch {
      setNetworkError('Could not reach the backend server for recognition.')
      lastNoMatchAtRef.current = Date.now()
    } finally {
      inFlightRef.current = false
      setIsChecking(false)
    }
  }, [])

  return (
    <div className="relative flex min-h-screen flex-col bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/40 md:flex-row">
      <Link
        to="/admin/login"
        aria-label="Admin login"
        title="Admin login"
        className="absolute right-4 top-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md ring-1 ring-slate-200/90 backdrop-blur transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <AdminIcon />
      </Link>

      {/* Left half: live camera with 5-point face detection */}
      <section
        aria-label="Camera"
        className="h-[52vh] w-full bg-slate-950 md:h-screen md:w-1/2"
      >
        <CameraView
          detectFaces
          detectionIntervalMs={700}
          onAnalysisChange={handleAnalysisChange}
        />
      </section>

      {/* Right half: live recognition results */}
      <section
        aria-label="Attendance"
        className="flex w-full flex-1 flex-col overflow-y-auto p-6 md:h-screen md:w-1/2 md:p-8"
      >
        <div className="mx-auto flex w-full max-w-xl flex-col space-y-6 pr-10">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
            <div>
              <span className="inline-block rounded-full bg-indigo-100/80 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                Kiosk Mode
              </span>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                Live Attendance
              </h1>
              <p className="mt-1 text-xs text-slate-500">{statusNote}</p>
            </div>

            {isChecking && (
              <span className="mt-1 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-xs ring-1 ring-slate-200">
                <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-500" />
                Matching
              </span>
            )}
          </div>

          {networkError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {networkError}
            </div>
          )}

          {latestMatch ? (
            <div className="rounded-2xl border border-emerald-200/90 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    latestMatch.cooldown_skipped
                      ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                      : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      latestMatch.cooldown_skipped ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                  {latestMatch.cooldown_skipped ? 'Recognized (Cooldown)' : 'Attendance Logged'}
                </span>
                {typeof latestMatch.distance === 'number' && (
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-500">
                    dist {latestMatch.distance.toFixed(3)}
                  </span>
                )}
              </div>

              <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                {latestMatch.full_name}
              </p>
              <p className="mt-1 font-mono text-sm font-semibold text-indigo-600">
                Staff ID: {latestMatch.staff_code}
              </p>

              <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm ring-1 ring-slate-200/70">
                <span className="text-slate-500">Timestamp</span>
                <span className="font-semibold text-slate-900">
                  {formatDateTime(latestMatch.logged_at)}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">Waiting for staff recognition</p>
              <p className="mt-1 text-xs text-slate-500">
                Look at the camera on the left. Matched staff details and timestamps will appear here.
              </p>
            </div>
          )}

          {history.length > 0 && (
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Recent activity
                </h2>
                <span className="text-xs text-slate-400">{history.length} recent</span>
              </div>
              <ul className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/90">
                {history.map((item, idx) => (
                  <li
                    key={item.id}
                    className={`flex items-center justify-between px-4 py-3 text-sm ${
                      idx === 0 ? 'bg-emerald-50/30' : ''
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <span className="font-semibold text-slate-900">{item.full_name}</span>
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-600">
                        {item.staff_code}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-medium text-slate-600">
                      {formatTimeOnly(item.logged_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}