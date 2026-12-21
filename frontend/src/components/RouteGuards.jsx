import { Heart } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

function FullPageLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white gap-3">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-gradient animate-pulse">
        <Heart className="h-7 w-7 fill-[#FF4D8D] text-[#FF4D8D]" />
      </div>
      <p className="text-sm font-medium text-slate-500">Loading your matches...</p>
    </div>
  )
}

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) return <FullPageLoader />
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <Outlet />
}

export function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth()

  if (loading) return <FullPageLoader />
  if (isAuthenticated) {
    return <Navigate to="/discover" replace />
  }
  return <Outlet />
}
