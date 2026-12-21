import { lazy, Suspense } from 'react'
import { Heart, MessageCircleHeart, Sparkles, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

const LandingHeartsCanvas = lazy(() => import('../components/three/LandingHeartsCanvas'))

export default function Landing() {
  return (
    <div className="relative min-h-screen bg-white flex flex-col overflow-hidden">
      <Suspense fallback={null}>
        <LandingHeartsCanvas />
      </Suspense>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-gradient shadow-sm">
            <Heart className="h-5 w-5 fill-[#FF4D8D] text-[#FF4D8D]" />
          </span>
          <span className="font-script text-3xl font-bold text-[#FF4D8D]">Spark</span>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#FF4D8D] transition-colors"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="btn-primary rounded-full px-5 py-2.5 text-sm font-semibold"
          >
            Join free
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-10">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div className="space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-rose-gradient px-4 py-1.5 text-xs font-semibold text-[#FF4D8D]">
              <Sparkles className="h-3.5 w-3.5" />
              Real connections, nearby
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-tight">
              Meet someone who{' '}
              <span className="font-script text-5xl sm:text-6xl lg:text-7xl text-[#FF4D8D] font-bold">
                sparks
              </span>{' '}
              joy.
            </h1>

            <p className="mx-auto max-w-lg text-base text-slate-600 sm:text-lg lg:mx-0">
              Swipe thoughtfully, match with people who share your vibe, and start real-time conversations in seconds.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <Link
                to="/register"
                className="btn-primary w-full sm:w-auto rounded-full px-8 py-3.5 text-center text-sm font-semibold"
              >
                Create your profile
              </Link>
              <Link
                to="/login"
                className="w-full sm:w-auto rounded-full border border-rose-200 bg-white px-8 py-3.5 text-center text-sm font-semibold text-[#FF4D8D] hover:bg-rose-50 transition-colors"
              >
                I already have an account
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-rose-gradient blur-2xl opacity-80" />
            <div className="relative rounded-[2rem] border border-rose-100 bg-white p-6 shadow-xl">
              <div className="aspect-[4/5] w-full overflow-hidden rounded-3xl bg-rose-gradient flex flex-col justify-between p-5">
                <div className="flex justify-between items-center">
                  <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#FF4D8D] shadow-sm flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> 3 km away
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm">
                    <Heart className="h-4 w-4 fill-[#FF4D8D] text-[#FF4D8D]" />
                  </span>
                </div>

                <div className="rounded-2xl bg-white/90 backdrop-blur-sm p-4 shadow-sm">
                  <p className="text-lg font-bold text-slate-900">Maya, 26</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Sunset walks, pour-over coffee, and weekend vinyl hunting.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between px-2">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <MessageCircleHeart className="h-4 w-4 text-[#FF4D8D]" />
                  Instant match &amp; live chat
                </div>
                <span className="font-script text-xl text-[#FF4D8D]">It&apos;s a match!</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
