import { useEffect, useState } from 'react'
import * as THREE from 'three'

let cachedHeartGeometry = null

export function getSharedHeartGeometry() {
  if (cachedHeartGeometry) return cachedHeartGeometry

  const shape = new THREE.Shape()
  const x = 0
  const y = 0
  shape.moveTo(x, y + 0.25)
  shape.bezierCurveTo(x, y + 0.25, x - 0.05, y, x - 0.25, y)
  shape.bezierCurveTo(x - 0.55, y, x - 0.55, y + 0.35, x - 0.55, y + 0.35)
  shape.bezierCurveTo(x - 0.55, y + 0.55, x - 0.35, y + 0.77, x, y + 0.95)
  shape.bezierCurveTo(x + 0.35, y + 0.77, x + 0.55, y + 0.55, x + 0.55, y + 0.35)
  shape.bezierCurveTo(x + 0.55, y + 0.35, x + 0.55, y, x + 0.25, y)
  shape.bezierCurveTo(x + 0.1, y, x, y + 0.25, x, y + 0.25)

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06,
  })
  geometry.center()
  // Flip Y so the heart points upright
  geometry.rotateZ(Math.PI)
  cachedHeartGeometry = geometry
  return geometry
}

export function useThreePerformance() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  )

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    const onVisibility = () => setIsTabVisible(document.visibilityState === 'visible')

    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return { isMobile, isTabVisible }
}
