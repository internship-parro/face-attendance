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
      className="h-6 w-6"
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
  const [statusNote, setStatusNote] = useState('Align a face in the camera to check in or out.')
  const [networkError, setNetworkError] = useState('')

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
        setStatusNote('Face detected — not matching any enrolled staff member.')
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
          ? 'Recognized (within cooldown window — already logged recently).'
          : 'Attendance timestamp recorded.',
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
        return [entry, ...prev].slice(0, 15)
      })
    } catch {
      setNetworkError('Could not reach the backend server for recognition.')
      lastNoMatchAtRef.current = Date.now()
    } finally {
      inFlightRef.current = false
    }
  }, [])

  return (
    <div className="relative flex min-h-screen flex-col bg-slate-100 md:flex-row">
      <Link
        to="/admin/login"
        aria-label="Admin login"
        title="Admin login"
        className="absolute right-4 top-4 z-20 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 shadow-md ring-1 ring-slate-200 transition hover:bg-indigo-50 hover:text-indigo-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <AdminIcon />
      </Link>

      {/* Left half: live camera with 5-point face detection */}
      <section aria-label="Camera" className="h-[52vh] w-full bg-slate-900 md:h-screen md:w-1/2">
        <CameraView
          detectFaces
          detectionIntervalMs={700}
          onAnalysisChange={handleAnalysisChange}
        />
      </section>

      {/* Right half: live recognition results */}
      <section
        aria-label="Attendance"
        className="flex w-full flex-1 flex-col justify-between overflow-y-auto p-6 md:h-screen md:w-1/2 md:p-8"
      >
        <div className="space-y-6 pr-10">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Live Attendance</h1>
            <p className="mt-1 text-xs text-slate-500">{statusNote}</p>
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
            <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-emerald-200">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {latestMatch.cooldown_skipped ? 'Recognized (Cooldown)' : 'Logged'}
                </span>
                {typeof latestMatch.distance === 'number' && (
                  <span className="font-mono text-xs text-slate-400">
                    dist: {latestMatch.distance.toFixed(3)}
                  </span>
                )}
              </div>

              <p className="mt-4 text-2xl font-bold text-slate-900">{latestMatch.full_name}</p>
              <p className="mt-1 font-mono text-sm font-semibold text-indigo-600">
                ID: {latestMatch.staff_code}
              </p>
              <p className="mt-3 text-sm text-slate-600">
                Time:{' '}
                <span className="font-semibold text-slate-900">
                  {formatDateTime(latestMatch.logged_at)}
                </span>
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">No staff match yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Enrolled staff will appear here with their ID and timestamp when recognized.
              </p>
            </div>
          )}

          {history.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recent activity
              </h2>
              <ul className="mt-3 divide-y divide-slate-200 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
                {history.map((item) => (
                  <li key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                    <div>
                      <span className="font-semibold text-slate-900">{item.full_name}</span>
                      <span className="ml-2 font-mono text-xs text-slate-500">
                        ({item.staff_code})
                      </span>
                    </div>
                    <span className="font-mono text-xs text-slate-600">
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