import { useEffect, type RefObject } from 'react'
import gsap from 'gsap'
import Lenis from 'lenis'

export function useExperience(root: RefObject<HTMLElement | null>, reducedMotion: boolean) {
  useEffect(() => {
    if (reducedMotion || !root.current) return
    const lenis = new Lenis({ anchors: true, lerp: .12, smoothWheel: !window.matchMedia('(pointer: coarse)').matches })
    const tick = (seconds: number) => lenis.raf(seconds * 1000)
    gsap.ticker.add(tick)

    const animations = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('.hero-copy h1 > span', { clipPath: 'inset(0 100% -20% 0)', x: -12, stagger: .10, duration: .8 })
        .from('[data-hero-visual]', { clipPath: 'inset(0 0 100% 0)', duration: 1.05 }, .14)
        .from('.hero-footer', { borderTopColor: 'transparent', duration: .55 }, .62)
    }, root)
    return () => {
      animations.revert()
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [root, reducedMotion])
}
