"use client"

import { useEffect } from "react"

interface Petal {
  x: number
  y: number
  vy: number
  vx: number
  rot: number
  vr: number
  size: number
  hue: number
  life: number
  max: number
}

/** At most 18 petals, falling once, gone within four seconds. Off with reduced motion. */
export function PetalFall() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const canvas = document.createElement("canvas")
    canvas.className = "pointer-events-none absolute inset-0 h-full w-full"
    canvas.setAttribute("aria-hidden", "true")
    const host = document.getElementById("order-confirmation")
    if (!host) return
    host.appendChild(canvas)

    const context = canvas.getContext("2d")
    if (!context) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const width = host.clientWidth
    const height = host.clientHeight
    canvas.width = width * dpr
    canvas.height = height * dpr
    context.setTransform(dpr, 0, 0, dpr, 0, 0)

    const petals: Petal[] = Array.from({ length: 18 }).map(() => ({
      x: Math.random() * width,
      y: -20 - Math.random() * 120,
      vy: 26 + Math.random() * 26,
      vx: -12 + Math.random() * 24,
      rot: Math.random() * Math.PI * 2,
      vr: -1.4 + Math.random() * 2.8,
      size: 4 + Math.random() * 4,
      hue: 18 + Math.random() * 16,
      life: 0,
      max: 3.4,
    }))

    let frame = 0
    let last = performance.now()
    let stopped = false

    const draw = (now: number) => {
      if (stopped) return
      const delta = Math.min(0.04, (now - last) / 1000)
      last = now
      context.clearRect(0, 0, width, height)
      let alive = false
      for (const petal of petals) {
        petal.life += delta
        if (petal.life >= petal.max) continue
        alive = true
        petal.y += petal.vy * delta
        petal.x += petal.vx * delta
        petal.rot += petal.vr * delta
        const alpha = Math.min(1, (petal.max - petal.life) / 1.2) * 0.5
        context.save()
        context.translate(petal.x, petal.y)
        context.rotate(petal.rot)
        context.fillStyle = `hsla(${petal.hue}, 62%, 58%, ${alpha})`
        context.beginPath()
        context.ellipse(0, 0, petal.size, petal.size * 0.5, 0, 0, Math.PI * 2)
        context.fill()
        context.restore()
      }
      if (alive) frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      canvas.remove()
    }
  }, [])

  return null
}
