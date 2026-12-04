import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import CameraView from '../components/CameraView'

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
  useEffect(() => {
    document.title = 'Face Attendance'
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

      {/* Left half: camera */}
      <section aria-label="Camera" className="h-[55vh] w-full bg-slate-900 md:h-screen md:w-1/2">
        <CameraView />
      </section>

      {/* Right half: recognition results (empty for now) */}
      <section
        aria-label="Attendance"
        className="flex w-full flex-1 items-center justify-center p-6 md:w-1/2"
      >
        <p className="text-sm text-slate-400">Recognition results will appear here.</p>
      </section>
    </div>
  )
}