import { forwardRef, useImperativeHandle, useRef } from 'react'
import { animate, motion, useMotionValue, useTransform } from 'framer-motion'
import { Heart, MapPin } from 'lucide-react'

const SWIPE_THRESHOLD = 110
const VELOCITY_THRESHOLD = 500
const EXIT_DISTANCE = 540

export const SwipeCard = forwardRef(function SwipeCard(
  { profile, isTop, stackIndex, onSwipe },
  ref
) {
  const x = useMotionValue(0)
  const isExitingRef = useRef(false)

  const rotate = useTransform(x, [-220, 0, 220], [-18, 0, 18])
  const opacity = useTransform(x, [-280, -140, 0, 140, 280], [0.25, 0.9, 1, 0.9, 0.25])
  const likeOpacity = useTransform(x, [25, 110], [0, 1])
  const nopeOpacity = useTransform(x, [-110, -25], [1, 0])

  const completeSwipe = (direction) => {
    if (isExitingRef.current) return
    isExitingRef.current = true
    const targetX = direction === 'like' ? EXIT_DISTANCE : -EXIT_DISTANCE
    animate(x, targetX, {
      duration: 0.26,
      ease: 'easeOut',
      onComplete: () => onSwipe(direction, profile),
    })
  }

  useImperativeHandle(ref, () => ({
    swipe: (direction) => {
      if (isTop) {
        completeSwipe(direction)
      }
    },
  }))

  const handleDragEnd = (_event, info) => {
    if (!isTop || isExitingRef.current) return
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) {
      completeSwipe('like')
    } else if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) {
      completeSwipe('dislike')
    }
  }

  const stackScale = 1 - stackIndex * 0.04
  const stackY = stackIndex * 12

  return (
    <motion.div
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : 0,
        opacity: isTop ? opacity : 1 - stackIndex * 0.15,
        zIndex: 20 - stackIndex,
      }}
      initial={{ scale: stackScale, y: stackY }}
      animate={{ scale: stackScale, y: stackY }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
      drag={isTop ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      whileDrag={{ cursor: 'grabbing' }}
      className={`absolute inset-0 rounded-[2rem] border border-rose-100 bg-white p-3 shadow-xl select-none ${
        isTop ? 'cursor-grab touch-pan-y' : 'pointer-events-none'
      }`}
    >
      <div className="relative h-full w-full overflow-hidden rounded-3xl bg-rose-gradient flex items-end">
        {profile.photo_url ? (
          <img
            src={profile.photo_url}
            alt={profile.name}
            draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Heart className="h-24 w-24 text-pink-200 fill-pink-200" />
          </div>
        )}

        {isTop && (
          <>
            <motion.div
              style={{ opacity: likeOpacity }}
              className="pointer-events-none absolute top-6 left-5 z-20 -rotate-12 rounded-xl border-4 border-emerald-400 bg-white/90 px-4 py-1 text-2xl font-extrabold tracking-widest text-emerald-500 shadow-md"
            >
              LIKE
            </motion.div>

            <motion.div
              style={{ opacity: nopeOpacity }}
              className="pointer-events-none absolute top-6 right-5 z-20 rotate-12 rounded-xl border-4 border-[#FF4D8D] bg-white/90 px-4 py-1 text-2xl font-extrabold tracking-widest text-[#FF4D8D] shadow-md"
            >
              NOPE
            </motion.div>
          </>
        )}

        {profile.distance_km !== null && profile.distance_km !== undefined && (
          <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#FF4D8D] shadow-sm">
            <MapPin className="h-3.5 w-3.5" />
            {profile.distance_km} km away
          </span>
        )}

        <div className="relative z-10 w-full bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 text-white">
          <h2 className="text-2xl font-bold">
            {profile.name}, {profile.age}
          </h2>
          <p className="text-xs uppercase tracking-wider text-pink-200 font-medium mt-0.5">
            {profile.gender}
          </p>
          {profile.bio && (
            <p className="text-sm text-white/90 mt-2 line-clamp-3">{profile.bio}</p>
          )}
        </div>
      </div>
    </motion.div>
  )
})
