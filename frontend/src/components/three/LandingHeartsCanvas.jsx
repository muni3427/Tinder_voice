import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment } from '@react-three/drei'
import * as THREE from 'three'
import { getSharedHeartGeometry, useThreePerformance } from './heartUtils'

const PINK_PALETTE = ['#FF4D8D', '#FF75A0', '#FFA3C4', '#FF2E79', '#FFC2D9']

function FloatingHeartsField({ count }) {
  const meshRef = useRef(null)
  const groupRef = useRef(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const geometry = useMemo(() => getSharedHeartGeometry(), [])

  const particles = useMemo(() => {
    return Array.from({ length: count }, (_, i) => ({
      x: (Math.random() - 0.5) * 16,
      y: (Math.random() - 0.5) * 11,
      z: (Math.random() - 0.5) * 5 - 1.5,
      scale: 0.28 + Math.random() * 0.45,
      speedY: 0.18 + Math.random() * 0.28,
      bobFreq: 0.6 + Math.random() * 0.8,
      bobAmp: 0.15 + Math.random() * 0.25,
      rotSpeed: (Math.random() - 0.5) * 0.7,
      phase: Math.random() * Math.PI * 2,
      color: PINK_PALETTE[i % PINK_PALETTE.length],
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

    // Subtle mouse parallax
    group.position.x = THREE.MathUtils.lerp(group.position.x, state.pointer.x * 0.65, 0.05)
    group.position.y = THREE.MathUtils.lerp(group.position.y, state.pointer.y * 0.4, 0.05)

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      p.y += p.speedY * dt
      if (p.y > 6.5) p.y = -6.5

      dummy.position.set(
        p.x + Math.sin(t * p.bobFreq + p.phase) * p.bobAmp,
        p.y,
        p.z
      )
      dummy.rotation.set(
        Math.sin(t * 0.5 + p.phase) * 0.25,
        t * p.rotSpeed + p.phase,
        Math.cos(t * 0.4 + p.phase) * 0.15
      )
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={groupRef}>
      <instancedMesh ref={meshRef} args={[geometry, null, count]}>
        <meshStandardMaterial roughness={0.28} metalness={0.12} />
      </instancedMesh>
    </group>
  )
}

export default function LandingHeartsCanvas() {
  const { isMobile, isTabVisible } = useThreePerformance()
  const count = isMobile ? 16 : 34

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-85">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={isTabVisible ? 'always' : 'demand'}
        camera={{ position: [0, 0, 10], fov: 45 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.9} color="#fff0f6" />
        <directionalLight position={[6, 8, 6]} intensity={1.1} color="#ffffff" />
        <pointLight position={[-6, -4, 4]} intensity={0.7} color="#ff85b3" />
        <Environment preset="sunset" environmentIntensity={0.35} />
        <FloatingHeartsField count={count} />
      </Canvas>
    </div>
  )
}
