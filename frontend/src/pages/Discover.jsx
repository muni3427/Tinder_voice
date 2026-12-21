import { AnimatePresence, motion } from 'framer-motion'
import { Heart, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { SwipeCard } from '../components/SwipeCard'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'

const DiscoverHeartsCanvas = lazy(() => import('../components/three/DiscoverHeartsCanvas'))
const MatchBurstCanvas = lazy(() => import('../components/three/MatchBurstCanvas'))

const DEFAULT_FILTERS = {
  min_age: 18,
  max_age: 60,
  gender: '',
  useDistance: false,
  max_distance_km: 50,
}

export default function Discover() {
  const { user } = useAuth()
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [swiping, setSwiping] = useState(false)
  const [error, setError] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [matchedUser, setMatchedUser] = useState(null)
  const [swipeSignal, setSwipeSignal] = useState(null)
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS)

  const cardRefs = useRef({})

  const buildQueryParams = (f) => ({
    min_age: f.min_age,
    max_age: f.max_age,
    gender: f.gender || undefined,
    max_distance_km: f.useDistance ? f.max_distance_km : undefined,
  })

  const loadProfiles = useCallback(async (activeFilters = filters) => {
    setLoading(true)
    setError('')
    try {
      const data = await api.discover(buildQueryParams(activeFilters))
      setProfiles(data)
    } catch (err) {
      setError(err.message || 'Could not load profiles.')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    loadProfiles(DEFAULT_FILTERS)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSwipe = useCallback(
    async (direction, profile) => {
      if (!profile || swiping) return
      setSwiping(true)
      setError('')
      setSwipeSignal({ direction, key: Date.now() })
      setProfiles((prev) => prev.filter((p) => p.id !== profile.id))
      try {
        const result = await api.swipe({ target_id: profile.id, direction })
        if (result.matched && result.user) {
          setMatchedUser(result.user)
        }
      } catch (err) {
        setError(err.message || 'Swipe failed.')
      } finally {
        setSwiping(false)
      }
    },
    [swiping]
  )

  const triggerButtonSwipe = (direction) => {
    if (!profiles.length || swiping) return
    const topId = profiles[0].id
    const card = cardRefs.current[topId]
    if (card) {
      card.swipe(direction)
    } else {
      handleSwipe(direction, profiles[0])
    }
  }

  const handleApplyFilters = (e) => {
    e.preventDefault()
    const normalized = {
      ...draftFilters,
      min_age: Math.min(draftFilters.min_age, draftFilters.max_age),
      max_age: Math.max(draftFilters.min_age, draftFilters.max_age),
    }
    setFilters(normalized)
    setDraftFilters(normalized)
    setDrawerOpen(false)
    loadProfiles(normalized)
  }

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setDraftFilters(DEFAULT_FILTERS)
    setDrawerOpen(false)
    loadProfiles(DEFAULT_FILTERS)
  }

  const visibleStack = profiles.slice(0, 3)

  return (
    <div className="relative mx-auto max-w-md space-y-5">
      <Suspense fallback={null}>
        <DiscoverHeartsCanvas swipeSignal={swipeSignal} />
      </Suspense>

      <div className="relative z-10 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Discover</h1>
          <p className="text-xs text-slate-500">Drag right to like, left to pass</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDraftFilters(filters)
            setDrawerOpen(true)
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-[#FF4D8D] hover:bg-rose-50 transition-colors shadow-xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="aspect-[3/4] w-full rounded-[2rem] bg-rose-gradient animate-pulse flex items-center justify-center">
          <Heart className="h-12 w-12 text-pink-300 fill-pink-300" />
        </div>
      ) : visibleStack.length > 0 ? (
        <div className="relative z-10 space-y-5">
          <div className="relative aspect-[3/4] w-full">
            {visibleStack.map((profile, idx) => (
              <SwipeCard
                key={profile.id}
                ref={(el) => {
                  if (el) cardRefs.current[profile.id] = el
                  else delete cardRefs.current[profile.id]
                }}
                profile={profile}
                isTop={idx === 0}
                stackIndex={idx}
                onSwipe={handleSwipe}
              />
            ))}
          </div>

          <div className="flex items-center justify-center gap-7 pt-1">
            <button
              type="button"
              disabled={swiping}
              onClick={() => triggerButtonSwipe('dislike')}
              aria-label="Pass"
              className="flex h-16 w-16 items-center justify-center rounded-full border border-rose-200 bg-white text-slate-500 shadow-md hover:bg-rose-50 hover:text-[#FF4D8D] transition-all active:scale-95 disabled:opacity-50"
            >
              <X className="h-7 w-7" />
            </button>
            <button
              type="button"
              disabled={swiping}
              onClick={() => triggerButtonSwipe('like')}
              aria-label="Like"
              className="btn-primary flex h-16 w-16 items-center justify-center rounded-full active:scale-95"
            >
              <Heart className="h-7 w-7 fill-white" />
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[2rem] border border-rose-100 bg-rose-gradient p-10 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
            <Sparkles className="h-8 w-8 text-[#FF4D8D]" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No more profiles nearby</h2>
          <p className="text-sm text-slate-600">
            You&apos;ve seen everyone matching your current filters. Try adjusting your age or distance range.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setDraftFilters(filters)
                setDrawerOpen(true)
              }}
              className="rounded-full border border-rose-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#FF4D8D] hover:bg-rose-50"
            >
              Adjust filters
            </button>
            <button
              type="button"
              onClick={() => loadProfiles(filters)}
              className="btn-primary rounded-full px-6 py-2.5 text-sm font-semibold"
            >
              Refresh stack
            </button>
          </div>
        </div>
      )}

      {/* Filters Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-xs p-0 sm:p-4"
            onClick={() => setDrawerOpen(false)}
          >
            <motion.form
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleApplyFilters}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl border border-rose-100 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">Discovery Filters</h2>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-full p-1.5 text-slate-400 hover:bg-rose-50 hover:text-[#FF4D8D]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Age range</span>
                  <span className="text-[#FF4D8D]">
                    {draftFilters.min_age} – {draftFilters.max_age}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Min</label>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      value={draftFilters.min_age}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, min_age: Number(e.target.value) || 18 }))
                      }
                      className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-3 py-2 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Max</label>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      value={draftFilters.max_age}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, max_age: Number(e.target.value) || 60 }))
                      }
                      className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-3 py-2 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Gender</label>
                <select
                  value={draftFilters.gender}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, gender: e.target.value }))}
                  className="w-full rounded-2xl border border-rose-100 bg-rose-50/30 px-4 py-2.5 text-sm focus:border-[#FF4D8D] focus:bg-white focus:outline-none"
                >
                  <option value="">Everyone</option>
                  <option value="woman">Women</option>
                  <option value="man">Men</option>
                  <option value="non-binary">Non-binary</option>
                </select>
              </div>

              <div className="space-y-2.5 rounded-2xl bg-rose-50/50 p-4">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={draftFilters.useDistance}
                      onChange={(e) =>
                        setDraftFilters((p) => ({ ...p, useDistance: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#FF4D8D] rounded"
                    />
                    Filter by max distance
                  </label>
                  <span className="text-xs font-bold text-[#FF4D8D]">
                    {draftFilters.useDistance ? `${draftFilters.max_distance_km} km` : 'Any'}
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={200}
                  step={5}
                  disabled={!draftFilters.useDistance}
                  value={draftFilters.max_distance_km}
                  onChange={(e) =>
                    setDraftFilters((p) => ({ ...p, max_distance_km: Number(e.target.value) }))
                  }
                  className="w-full accent-[#FF4D8D] disabled:opacity-40"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-full px-4 py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 rounded-full py-2.5 text-sm font-semibold"
                >
                  Apply filters
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Match Modal */}
      <AnimatePresence>
        {matchedUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-sm overflow-hidden rounded-[2rem] bg-white p-8 text-center shadow-2xl border border-rose-100"
            >
              <Suspense fallback={null}>
                <MatchBurstCanvas />
              </Suspense>

              <div className="relative z-20">
                <div className="mx-auto mb-5 flex items-center justify-center -space-x-4">
                  <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-rose-gradient shadow-lg flex items-center justify-center">
                    {user?.photo_url ? (
                      <img
                        src={user.photo_url}
                        alt={user.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xl font-bold text-[#FF4D8D]">
                        {user?.name?.[0]?.toUpperCase() || 'Y'}
                      </span>
                    )}
                  </div>
                  <div className="z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#FF4D8D] text-white shadow-md ring-4 ring-white">
                    <Heart className="h-4 w-4 fill-white" />
                  </div>
                  <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-rose-gradient shadow-lg flex items-center justify-center">
                    {matchedUser.photo_url ? (
                      <img
                        src={matchedUser.photo_url}
                        alt={matchedUser.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xl font-bold text-[#FF4D8D]">
                        {matchedUser.name?.[0]?.toUpperCase() || 'M'}
                      </span>
                    )}
                  </div>
                </div>

                <p className="font-script text-4xl font-bold text-[#FF4D8D]">It&apos;s a Match!</p>
                <p className="mt-2 text-sm text-slate-600">
                  You and <span className="font-semibold text-slate-900">{matchedUser.name}</span>{' '}
                  liked each other.
                </p>
                <div className="mt-6 flex flex-col gap-2.5">
                  <Link to="/matches" className="btn-primary rounded-full py-3 text-sm font-semibold">
                    Go to Matches
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMatchedUser(null)}
                    className="rounded-full py-2.5 text-sm font-medium text-slate-500 hover:text-slate-700"
                  >
                    Keep swiping
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
