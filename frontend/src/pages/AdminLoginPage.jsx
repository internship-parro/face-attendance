import { Link } from 'react-router-dom'

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center shadow-md ring-1 ring-slate-200">
        <h1 className="text-xl font-bold text-slate-900">Admin login</h1>
        <p className="mt-2 text-sm text-slate-500">The login form comes in the next stage.</p>
        <Link
          to="/"
          className="mt-6 inline-block text-sm font-semibold text-indigo-600 hover:underline"
        >
          Back to camera
        </Link>
      </div>
    </div>
  )
}