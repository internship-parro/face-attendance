import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CameraView from '../components/CameraView'
import { authFetch, getToken } from '../lib/auth'

const TARGET_SAMPLES = 5

export default function AddStaffPage() {
  const navigate = useNavigate()
  const [staffCode, setStaffCode] = useState('')
  const [fullName, setFullName] = useState('')
  const [samples, setSamples] = useState([])
  const [analysis, setAnalysis] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.title = 'Add Staff - Face Attendance'
    if (!getToken()) {
      navigate('/admin/login', { replace: true })
    }
  }, [navigate])

  const handleAnalysisChange = useCallback((nextAnalysis) => {
    setAnalysis(nextAnalysis)
  }, [])

  const isFaceReady = Boolean(analysis?.quality?.ready)
  const canCapture =
    samples.length < TARGET_SAMPLES &&
    isFaceReady &&
    Array.isArray(analysis?.descriptor) &&
    analysis.descriptor.length === 128

  function handleCaptureSample() {
    setError('')
    if (!canCapture) {
      setError(analysis?.quality?.reason || 'Wait for a clear face with 5 detected points.')
      return
    }
    setSamples((prev) => [...prev, analysis.descriptor])
  }

  function handleResetSamples() {
    setSamples([])
    setError('')
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    if (!staffCode.trim() || !fullName.trim()) {
      setError('Enter both a Staff ID and Name.')
      return
    }

    if (samples.length < TARGET_SAMPLES) {
      setError(`Capture all ${TARGET_SAMPLES} face samples before saving.`)
      return
    }

    setSaving(true)
    try {
      const res = await authFetch('/api/staff', {
        method: 'POST',
        body: JSON.stringify({
          staff_code: staffCode.trim(),
          full_name: fullName.trim(),
          embeddings: samples,
        }),
      })

      if (res.status === 401) {
        navigate('/admin/login', { replace: true })
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.detail || 'Could not save staff member.')
        setSaving(false)
        return
      }

      navigate('/admin/staff', { replace: true })
    } catch {
      setError('Could not reach the server.')
      setSaving(false)
    }
  }

  const qualityMessage =
    analysis?.quality?.reason || 'Point the camera at your face to see the 5-point alignment check.'

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-indigo-50/40 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/90">
          <div>
            <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-200/70">
              Enrollment
            </span>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
              Add staff member
            </h1>
            <p className="text-sm text-slate-500">
              Enter staff info, align using the 5-point check, and capture {TARGET_SAMPLES} samples.
            </p>
          </div>
          <Link
            to="/admin/staff"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to staff
          </Link>
        </header>

        <form
          onSubmit={handleSubmit}
          className="grid gap-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/90 md:grid-cols-2"
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="staffCode" className="block text-sm font-semibold text-slate-700">
                Staff ID
              </label>
              <input
                id="staffCode"
                type="text"
                required
                placeholder="e.g. STF-001"
                value={staffCode}
                onChange={(e) => setStaffCode(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
              />
            </div>

            <div>
              <label htmlFor="fullName" className="block text-sm font-semibold text-slate-700">
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                required
                placeholder="e.g. Priya Nair"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
              />
            </div>

            <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-800">
                  Face samples: {samples.length} / {TARGET_SAMPLES}
                </span>
                {samples.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetSamples}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Reset samples
                  </button>
                )}
              </div>

              <div className="mt-3 grid grid-cols-5 gap-2">
                {Array.from({ length: TARGET_SAMPLES }, (_, idx) => (
                  <div
                    key={idx}
                    className={`flex h-7 items-center justify-center rounded-lg text-xs font-semibold transition ${
                      idx < samples.length
                        ? 'bg-emerald-500 text-white shadow-2xs'
                        : 'bg-slate-200/80 text-slate-500'
                    }`}
                  >
                    {idx + 1}
                  </div>
                ))}
              </div>

              <div
                className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
                  isFaceReady
                    ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                {qualityMessage}
              </div>

              <button
                type="button"
                onClick={handleCaptureSample}
                disabled={!canCapture}
                className="mt-3 w-full rounded-lg border border-indigo-600 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400 disabled:hover:bg-white"
              >
                {samples.length >= TARGET_SAMPLES
                  ? 'All 5 samples captured'
                  : `Capture sample ${samples.length + 1} of ${TARGET_SAMPLES}`}
              </button>
            </div>

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? 'Saving staff...' : 'Save staff'}
            </button>
          </div>

          <div className="flex flex-col">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">Live 5-point face check</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isFaceReady
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isFaceReady ? 'Aligned' : 'Adjusting'}
              </span>
            </div>
            <div className="h-72 overflow-hidden rounded-xl bg-slate-950 ring-1 ring-slate-800 md:h-full md:min-h-80">
              <CameraView detectFaces onAnalysisChange={handleAnalysisChange} />
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}