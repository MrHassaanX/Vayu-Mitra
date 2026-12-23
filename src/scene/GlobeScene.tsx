import { useEffect, useMemo, useRef, Suspense } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, useTexture } from '@react-three/drei'
import { AdditiveBlending, MathUtils, Vector3, type Group } from 'three'
import { surfaceFragment, surfaceVertex, trailFragment, trailVertex } from './shaders'

const radius = 1.64
const cameraPosition: [number, number, number] = [0, .39, 5.75]
const texturePath = import.meta.env.BASE_URL + 'blue-marble.webp'
const lightsPath = import.meta.env.BASE_URL + 'earth-at-night.webp'

export type GlobeMode = 'atmosphere' | 'grid'

export interface GlobeProps {
  accent: string
  mode: GlobeMode
  reducedMotion: boolean
  compact: boolean
  running: boolean
  pauseRotation: boolean
  zoom: { action: 'in' | 'out' | 'reset'; sequence: number }
  onReady: () => void
}

function orbitPoints(size: number) {
  return new Float32Array(Array.from({ length: 181 }, (_, index) => {
    const angle = index / 180 * Math.PI * 2
    return [Math.cos(angle) * size, Math.sin(angle) * size, 0]
  }).flat())
}

function OrbitalPath({ positions, index, reducedMotion, accent }: { accent: string; positions: Float32Array; index: number; reducedMotion: boolean }) {
  const uniforms = useMemo(() => ({ time: { value: 0 }, offset: { value: index * 0.36 } }), [index])
  useFrame(({ clock }) => { if (!reducedMotion) uniforms.time.value = clock.elapsedTime })
  return (
    <group rotation={[.65 + index * .24, -.34 + index * .31, 0]}>
      <lineLoop>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <lineBasicMaterial color={accent} transparent opacity={[.48, .26, .16][index]} depthWrite={false} />
      </lineLoop>
      <points>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <shaderMaterial uniforms={uniforms} vertexShader={trailVertex} fragmentShader={trailFragment} transparent depthWrite={false} blending={AdditiveBlending} />
      </points>
    </group>
  )
}

function AtmosphericObject({ accent, mode, compact, reducedMotion, pauseRotation, zoom, onReady }: GlobeProps) {
  const globe = useRef<Group>(null)
  const ringSystem = useRef<Group>(null)
  const lastZoom = useRef(0)
  const lastMode = useRef<GlobeMode>('atmosphere')
  const target = useRef<{ distance: number; latitudeOffset: number } | null>(null)
  const [texture, nightMap] = useTexture([texturePath, lightsPath])
  const segments = compact ? 96 : 144
  const uniforms = useMemo(() => ({ earth: { value: texture }, nightMap: { value: nightMap }, time: { value: 0 }, field: { value: 0 } }), [texture, nightMap])
  const rings = useMemo(() => [orbitPoints(1.92), orbitPoints(2.32), orbitPoints(2.68)], [])
  const direction = useMemo(() => new Vector3(), [])
  useEffect(() => {
    const frame = requestAnimationFrame(onReady)
    return () => cancelAnimationFrame(frame)
  }, [onReady])

  useFrame(({ clock, camera, pointer }, delta) => {
    const step = Math.min(delta, .05)
    uniforms.time.value = reducedMotion ? 0 : clock.elapsedTime
    uniforms.field.value = reducedMotion ? Number(mode === 'grid') : MathUtils.damp(uniforms.field.value, Number(mode === 'grid'), 4, step)
    if (!reducedMotion && globe.current) {
      if (!pauseRotation) globe.current.rotation.y += step * .036
      globe.current.rotation.x = MathUtils.damp(globe.current.rotation.x, !compact && pauseRotation ? -pointer.y * .036 : 0, 5, step)
    }
    if (!reducedMotion && ringSystem.current) {
      ringSystem.current.rotation.z = -.29 + Math.sin(clock.elapsedTime * .19) * .09
      ringSystem.current.rotation.y = MathUtils.damp(ringSystem.current.rotation.y, !compact && pauseRotation ? pointer.x * .12 : 0, 4, step)
    }
    if (lastMode.current !== mode) {
      lastMode.current = mode
      target.current = { distance: MathUtils.clamp(camera.position.length() + (mode === 'grid' ? -.4 : .4), 3.65, 8.2), latitudeOffset: mode === 'grid' ? .12 : -.12 }
    }
    if (lastZoom.current !== zoom.sequence) {
      lastZoom.current = zoom.sequence
      if (zoom.action === 'reset') {
        camera.position.set(...cameraPosition)
        camera.lookAt(0, 0, 0)
        if (globe.current) globe.current.rotation.y = -2.67
        target.current = null
      } else {
        const distance = MathUtils.clamp(camera.position.length() + (zoom.action === 'in' ? -.74 : .74), 3.65, 8.2)
        target.current = { distance, latitudeOffset: 0 }
      }
    }
    if (target.current) {
      const current = camera.position.length()
      const next = reducedMotion ? target.current.distance : MathUtils.damp(current, target.current.distance, 8, step)
      direction.copy(camera.position).normalize()
      direction.y += target.current.latitudeOffset * (reducedMotion ? 1 : step * 2)
      camera.position.copy(direction.normalize().multiplyScalar(next))
      camera.lookAt(0, 0, 0)
      if (reducedMotion || Math.abs(next - target.current.distance) < .013) target.current = null
    }
  })

  return (
    <>
      <group ref={globe} rotation={[0, -2.67, .12]}>
        <mesh>
          <sphereGeometry args={[radius, segments, segments / 2]} />
          <shaderMaterial uniforms={uniforms} vertexShader={surfaceVertex} fragmentShader={surfaceFragment} />
        </mesh>
      </group>
      <group ref={ringSystem} rotation={[0, 0, -.29]}>
        {rings.map((positions, index) => <OrbitalPath accent={accent} key={index} positions={positions} index={index} reducedMotion={reducedMotion} />)}
      </group>
      <OrbitControls makeDefault enablePan={false} enableZoom={!compact} minDistance={3.65} maxDistance={8.2} minPolarAngle={.28} maxPolarAngle={Math.PI - .28} rotateSpeed={.54} zoomSpeed={.61} enableDamping={!reducedMotion} dampingFactor={.09} onStart={() => { target.current = null }} />
    </>
  )
}

export default function GlobeScene(props: GlobeProps) {
  return (
    <Canvas className="globe-canvas" camera={{ position: cameraPosition, fov: 37, near: .1, far: 28 }} dpr={[1, props.compact ? 1.3 : 1.6]} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} frameloop={props.running ? (props.reducedMotion ? 'demand' : 'always') : 'never'}>
      <Suspense fallback={null}><AtmosphericObject {...props} /></Suspense>
    </Canvas>
  )
}
