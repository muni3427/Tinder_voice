import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getSharedHeartGeometry, useThreePerformance } from './heartUtils'

const BURST_COLORS = ['#FF4D8D', '#FF85B3', '#FFD166', '#FF2E79', '#FFC2D9', '#34D399']

function BurstParticles({ heartCount, confettiCount }) {
  const heartsRef = useRef(null)
  const confettiRef = useRef(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const heartGeo = useMemo(() => getSharedHeartGeometry(), [])
  const confettiGeo = useMemo(() => new THREE.BoxGeometry(0.14, 0.24, 0.03), [])

  const makeBurstData = (count, isHeart) =>
    Array.from({ length: count }, (_, i) => {
      const angle = Math.random() * Math.PI * 2
      const speed = (isHeart ? 2.4 : 3.2) + Math.random() * 3.8
      return {
        x: (Math.random() - 0.5) * 0.4,
        y: (Math.random() - 0.5) * 0.4,
        z: (Math.random() - 0.5) * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 1.4,
        vz: (Math.random() - 0.5) * 2.5,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        vrx: (Math.random() - 0.5) * 6,
        vry: (Math.random() - 0.5) * 6,
        scale: isHeart ? 0.24 + Math.random() * 0.26 : 0.7 + Math.random() * 0.6,
        color: BURST_COLORS[i % BURST_COLORS.length],
      }
    })

  const hearts = useMemo(() => makeBurstData(heartCount, true), [heartCount])
  const confetti = useMemo(() => makeBurstData(confettiCount, false), [confettiCount])

  useEffect(() => {
    const color = new THREE.Color()
    if (heartsRef.current) {
      hearts.forEach((p, i) => {
        color.set(p.color)
        heartsRef.current.setColorAt(i, color)
      })
      if (heartsRef.current.instanceColor) heartsRef.current.instanceColor.needsUpdate = true
    }
    if (confettiRef.current) {
      confetti.forEach((p, i) => {
        color.set(p.color)
        confettiRef.current.setColorAt(i, color)
      })
      if (confettiRef.current.instanceColor) confettiRef.current.instanceColor.needsUpdate = true
    }
  }, [hearts, confetti])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    const updateGroup = (ref, list) => {
      const mesh = ref.current
      if (!mesh) return
      for (let i = 0; i < list.length; i++) {
        const p = list[i]
        p.vy -= 4.2 * dt
        p.vx *= 0.985
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        p.rx += p.vrx * dt
        p.ry += p.vry * dt

        dummy.position.set(p.x, p.y, p.z)
        dummy.rotation.set(p.rx, p.ry, 0)
        dummy.scale.setScalar(p.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }

    updateGroup(heartsRef, hearts)
    updateGroup(confettiRef, confetti)
  })

  return (
    <>
      <instancedMesh ref={heartsRef} args={[heartGeo, null, heartCount]}>
        <meshStandardMaterial roughness={0.25} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={confettiRef} args={[confettiGeo, null, confettiCount]}>
        <meshStandardMaterial roughness={0.35} metalness={0.1} />
      </instancedMesh>
    </>
  )
}

export default function MatchBurstCanvas() {
  const { isMobile, isTabVisible } = useThreePerformance()
  const heartCount = isMobile ? 20 : 40
  const confettiCount = isMobile ? 24 : 48

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[2rem]">
      <Canvas
        dpr={[1, 1.5]}
        frameloop={isTabVisible ? 'always' : 'demand'}
        camera={{ position: [0, 0, 7], fov: 50 }}
        gl={{ alpha: true, antialias: false, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={1.0} />
        <directionalLight position={[4, 6, 5]} intensity={1.1} />
        <BurstParticles heartCount={heartCount} confettiCount={confettiCount} />
      </Canvas>
    </div>
  )
}
