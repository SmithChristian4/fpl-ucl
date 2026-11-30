<script setup lang="ts">
/**
 * Full-screen confetti drawn on a canvas, so it needs no dependency and never blocks clicks.
 * Fires once when mounted unless `auto` is false; call `fire()` to go again.
 * Does nothing for visitors who ask for reduced motion.
 */
const props = withDefaults(defineProps<{
  auto?: boolean
  pieces?: number
}>(), {
  auto: true,
  pieces: 180,
})

interface Piece {
  x: number
  y: number
  vx: number
  vy: number
  width: number
  height: number
  rotation: number
  spin: number
  colour: string
  age: number
  life: number
}

const COLOURS = ['#f5c542', '#f5c542', '#f4f7fb', '#00a3e0', '#2ee6c7', '#7b6cff', '#e85cff', '#ff6b4a']
const FRAME_MS = 1000 / 60

const canvas = ref<HTMLCanvasElement | null>(null)
let pieces: Piece[] = []
let frame = 0
let last = 0

function between(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function spawn(width: number, height: number) {
  const power = Math.max(0.75, Math.min(1.35, height / 800))
  const next: Piece[] = []
  for (let index = 0; index < props.pieces; index += 1) {
    const fromLeft = index % 2 === 0
    // Two cannons at the bottom corners, firing up and in towards the middle.
    const angle = fromLeft ? between(-80, -40) : between(-140, -100)
    const speed = between(11, 24) * power
    next.push({
      x: fromLeft ? 0 : width,
      y: height * 0.82,
      vx: Math.cos(angle * Math.PI / 180) * speed,
      vy: Math.sin(angle * Math.PI / 180) * speed,
      width: between(6, 11),
      height: between(8, 16),
      rotation: between(0, Math.PI * 2),
      spin: between(-0.25, 0.25),
      colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
      age: 0,
      life: between(150, 260),
    })
  }
  return next
}

function draw(now: number) {
  const element = canvas.value
  const context = element?.getContext('2d')
  if (!element || !context) return

  const step = Math.min(3, (now - last) / FRAME_MS)
  last = now
  const scale = window.devicePixelRatio || 1
  context.setTransform(scale, 0, 0, scale, 0, 0)
  context.clearRect(0, 0, element.width, element.height)

  const floor = element.height / scale + 40
  pieces = pieces.filter((piece) => piece.age < piece.life && piece.y < floor)
  for (const piece of pieces) {
    piece.age += step
    piece.vy += 0.32 * step
    piece.vx *= 0.985 ** step
    piece.vy *= 0.99 ** step
    piece.x += piece.vx * step
    piece.y += piece.vy * step
    piece.rotation += piece.spin * step

    context.save()
    context.globalAlpha = Math.min(1, (piece.life - piece.age) / 40)
    context.translate(piece.x, piece.y)
    context.rotate(piece.rotation)
    context.fillStyle = piece.colour
    // Squash the width over time so each piece appears to tumble.
    const tumble = Math.cos(piece.age * 0.2 + piece.rotation)
    context.fillRect(-piece.width * tumble / 2, -piece.height / 2, piece.width * tumble, piece.height)
    context.restore()
  }

  if (pieces.length) {
    frame = requestAnimationFrame(draw)
  }
  else {
    frame = 0
    context.clearRect(0, 0, element.width, element.height)
  }
}

function fire() {
  const element = canvas.value
  if (!import.meta.client || !element) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  const scale = window.devicePixelRatio || 1
  element.width = window.innerWidth * scale
  element.height = window.innerHeight * scale
  pieces = [...pieces, ...spawn(window.innerWidth, window.innerHeight)]
  if (!frame) {
    last = performance.now()
    frame = requestAnimationFrame(draw)
  }
}

onMounted(() => {
  if (props.auto) fire()
})

onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame)
  pieces = []
})

defineExpose({ fire })
</script>

<template>
  <canvas
    ref="canvas"
    class="pointer-events-none fixed inset-0 z-50 h-full w-full"
    aria-hidden="true"
  />
</template>
