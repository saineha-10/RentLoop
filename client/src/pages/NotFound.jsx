import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-3">
      <h1 className="text-4xl font-bold text-slate-900">404</h1>
      <p className="text-slate-600">This page could not be found.</p>
      <Link to="/" className="inline-block px-4 py-2 rounded-md bg-indigo-600 text-white font-medium hover:bg-indigo-500">
        Go home
      </Link>
    </div>
  )
}
