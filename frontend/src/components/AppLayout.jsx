import { Heart, Flame, MessageCircle, User, LogOut } from 'lucide-react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-pink-50 text-[#FF4D8D]'
        : 'text-slate-600 hover:bg-rose-50/70 hover:text-[#FF4D8D]'
    }`

  const mobileTabClass = ({ isActive }) =>
    `flex flex-col items-center justify-center gap-1 py-2 text-xs font-medium transition-colors ${
      isActive ? 'text-[#FF4D8D]' : 'text-slate-400 hover:text-slate-600'
    }`

  return (
    <div className="min-h-screen bg-white flex flex-col pb-16 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-rose-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/discover" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-gradient text-[#FF4D8D] shadow-sm">
              <Heart className="h-5 w-5 fill-[#FF4D8D]" />
            </span>
            <span className="font-script text-3xl font-bold text-[#FF4D8D]">Spark</span>
          </Link>

          <nav className="hidden md:flex items-center gap-2">
            <NavLink to="/discover" className={navLinkClass}>
              <Flame className="h-4 w-4" />
              Discover
            </NavLink>
            <NavLink to="/matches" className={navLinkClass}>
              <MessageCircle className="h-4 w-4" />
              Matches
            </NavLink>
            <NavLink to="/profile" className={navLinkClass}>
              <User className="h-4 w-4" />
              {user?.name || 'Profile'}
            </NavLink>
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-100 px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:border-pink-200 hover:bg-rose-50 hover:text-[#FF4D8D] transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-3 border-t border-rose-100 bg-white/95 backdrop-blur-md md:hidden">
        <NavLink to="/discover" className={mobileTabClass}>
          <Flame className="h-5 w-5" />
          Discover
        </NavLink>
        <NavLink to="/matches" className={mobileTabClass}>
          <MessageCircle className="h-5 w-5" />
          Matches
        </NavLink>
        <NavLink to="/profile" className={mobileTabClass}>
          <User className="h-5 w-5" />
          Profile
        </NavLink>
      </nav>
    </div>
  )
}
