import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getSharedHeartGeometry, useThreePerformance } from './heartUtils'

const SOFT_PALETTE = ['#FF85B3', '#FFB3CE', '#FFD1E3', '#FF4D8D']

function DiscoverHeartsField({ count, swipeSignal }) {
  const meshRef = useRef(null)
  const groupRef = useRef(null)
  const impulseRef = useRef(0)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const geometry = useMemo(() => getSharedHeartGeometry(), [])

  useEffect(() => {
    if (!swipeSignal?.direction) return
    impulseRef.current = swipeSignal.direction === 'like' ? 1 : -1
  }, [swipeSignal])

  const particles = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * 10,
      y: (Math.random() - 0.5) * 10,
      z: (Math.random() - 0.5) * 3 - 2,
      scale: 0.22 + Math.random() * 0.26,
      speedY: 0.08 + Math.random() * 0.14,
      rotSpeed: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
      color: SOFT_PALETTE[i % SOFT_PALETTE.length],
    }))
  }, [count])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    const color = new THREE.Color()
    particles.forEach((p, i) => {
      color.set(p.color)
      mesh.setColorAt(i, color)
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [particles])

  useFrame((state, delta) => {
    const mesh = meshRef.current
    const group = groupRef.current
    if (!mesh || !group) return

    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    // Smoothly react to swipe direction and decay back to neutral
    impulseRef.current = THREE.MathUtils.lerp(impulseRef.current, 0, 0.06)
    group.position.x = THREE.MathUtils.lerp(group.position.x, impulseRef.current * 0.85, 0.1)
    group.rotation.z = THREE.MathUtils.lerp(group.rotation.z, -impulseRef.current * 0.12, 0.1)

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      p.y += p.speedY * dt
      if (p.y > 5.5) p.y = -5.5

      dummy.position.set(p.x + Math.sin(t * 0.4 + p.phase) * 0.2, p.y, p.z)
      dummy.rotation.set(0.1, t * p.rotSpeed + p.phase, 0)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[geometry, null, count]}>
        <meshStandardMaterial roughness={0.35} metalness={0.08} transparent opacity={0.45} />
      </instancedMesh>
    </group>
  )
}

export default function DiscoverHeartsCanvas({ swipeSignal }) {
  const { isMobile, isTabVisible } = useThreePerformance()
  const count = isMobile ? 10 : 20

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={isTabVisible ? 'always' : 'demand'}
        camera={{ position: [0, 0, 8], fov: 45 }}
        gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={1.0} color="#fff5f8" />
        <directionalLight position={[4, 6, 5]} intensity={0.9} color="#ffffff" />
        <DiscoverHeartsField count={count} swipeSignal={swipeSignal} />
      </Canvas>
    </div>
  )
}
