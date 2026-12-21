import { ChevronRight, Heart, MessageCircle, RefreshCw, Sparkles } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'

export default function Matches() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMatches = useCallback(() => {
    setLoading(true)
    setError('')
    api
      .getMatches()
      .then((data) => setMatches(data))
      .catch((err) => setError(err.message || 'Could not load matches.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Matches</h1>
          <p className="text-sm text-slate-500">
            {matches.length > 0
              ? `${matches.length} mutual ${matches.length === 1 ? 'connection' : 'connections'}`
              : 'People who liked you back'}
          </p>
        </div>
        <Link
          to="/discover"
          className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-[#FF4D8D] hover:bg-rose-50 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Discover
        </Link>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadMatches}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#FF4D8D] shadow-xs hover:bg-rose-50"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[3/4] rounded-3xl bg-rose-gradient animate-pulse" />
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 rounded-3xl bg-rose-gradient animate-pulse" />
            ))}
          </div>
        </div>
      ) : matches.length === 0 ? (
        <div className="rounded-[2rem] border border-rose-100 bg-rose-gradient p-10 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
            <Heart className="h-8 w-8 text-[#FF4D8D] fill-[#FF4D8D]" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">No matches yet</h2>
          <p className="text-sm text-slate-600 max-w-sm mx-auto">
            Keep exploring Discover to find someone who shares your spark.
          </p>
          <Link
            to="/discover"
            className="btn-primary inline-block rounded-full px-7 py-2.5 text-sm font-semibold"
          >
            Start swiping
          </Link>
        </div>
      ) : (
        <>
          {/* Matches Grid */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FF4D8D]">
              Matches Grid
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {matches.map((match) => (
                <Link
                  key={match.id}
                  to={`/chat/${match.id}`}
                  state={{ matchUser: match.user }}
                  className="group relative aspect-[3/4] overflow-hidden rounded-3xl border border-rose-100 bg-rose-gradient shadow-sm hover:shadow-md transition-all"
                >
                  {match.user.photo_url ? (
                    <img
                      src={match.user.photo_url}
                      alt={match.user.name}
                      className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Heart className="h-12 w-12 text-pink-200 fill-pink-200" />
                    </div>
                  )}
                  <span className="absolute top-3 right-3 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 shadow-xs">
                    <Heart className="h-3.5 w-3.5 fill-[#FF4D8D] text-[#FF4D8D]" />
                  </span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-3.5 text-white">
                    <p className="truncate font-bold text-sm">
                      {match.user.name}, {match.user.age}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Chat List */}
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FF4D8D]">
              Messages
            </h2>
            <div className="divide-y divide-rose-100 rounded-3xl border border-rose-100 bg-white shadow-xs overflow-hidden">
              {matches.map((match) => (
                <Link
                  key={match.id}
                  to={`/chat/${match.id}`}
                  state={{ matchUser: match.user }}
                  className="flex items-center justify-between gap-4 p-4 hover:bg-rose-50/50 transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {match.user.photo_url ? (
                      <img
                        src={match.user.photo_url}
                        alt={match.user.name}
                        className="h-14 w-14 shrink-0 rounded-full object-cover border-2 border-rose-100"
                      />
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-rose-gradient text-[#FF4D8D] font-bold text-lg border-2 border-rose-100">
                        {match.user.name?.[0]?.toUpperCase() || '?'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">
                        {match.user.name}, {match.user.age}
                      </h3>
                      <p className="truncate text-xs text-slate-500 mt-0.5">
                        {match.user.bio || 'Tap to start chatting'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[#FF4D8D]">
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1 text-xs font-semibold">
                      <MessageCircle className="h-3.5 w-3.5" />
                      Chat
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
