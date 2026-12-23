<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { I_DOT, DOT, MARK_PATH, WORDMARK, WORD_PATH } from './logo'

const props = withDefaults(defineProps<{ loop?: boolean }>(), { loop: true })

const root = ref<SVGSVGElement | null>(null)
const dot = ref<SVGCircleElement | null>(null)

type Pose = { x: number; y: number; sx: number; sy: number; rot: number; foot: boolean }
type Segment = { dur: number; pose: (t: number) => Pose }

const R = DOT.r
const AT_I = { x: I_DOT.cx, y: I_DOT.cy }
const AT_H = { x: DOT.cx, y: DOT.cy }

const rest = (p: { x: number; y: number }): Pose => ({ ...p, sx: 1, sy: 1, rot: 0, foot: true })

function transform({ x, y, sx, sy, rot, foot }: Pose) {
  if (foot) return `translate(${x} ${y + R}) scale(${sx} ${sy}) translate(0 ${-R})`
  const deg = (rot * 180) / Math.PI
  return `translate(${x} ${y}) rotate(${deg}) scale(${sx} ${sy}) rotate(${-deg})`
}

const CROUCH = 0.2
const FLIGHT = 0.7
const SETTLE = 0.75
const APEX = 56

function hop(from: { x: number; y: number }, to: { x: number; y: number }): Segment[] {
  const dir = Math.sign(to.x - from.x)
  const vx = (to.x - from.x) / FLIGHT
  const v0 = Math.hypot(vx, (4 * APEX) / FLIGHT)
  return [
    {
      dur: CROUCH,
      pose: (t) => {
        const k = Math.sin((t / CROUCH) * Math.PI * 0.5)
        return { ...rest(from), sy: 1 - 0.22 * k, sx: 1 + 0.14 * k }
      },
    },
    {
      dur: FLIGHT,
      pose: (t) => {
        const u = t / FLIGHT
        const vy = (-4 * APEX * (1 - 2 * u)) / FLIGHT
        const stretch = 1 + 0.26 * (Math.hypot(vx, vy) / v0) ** 2
        return {
          x: from.x + (to.x - from.x) * u,
          y: from.y - 4 * APEX * u * (1 - u),
          sx: stretch,
          sy: 1 / stretch,
          rot: Math.atan2(vy, vx),
          foot: false,
        }
      },
    },
    {
      dur: SETTLE,
      pose: (t) => {
        const ring = Math.exp(-6.5 * t)
        const squash = 0.3 * ring * Math.cos(17 * t)
        return {
          x: to.x + dir * 7 * Math.exp(-7 * t) * Math.sin(13 * t),
          y: to.y,
          sx: 1 + squash * 0.8,
          sy: 1 - squash,
          rot: 0,
          foot: true,
        }
      },
    },
  ]
}

const hold = (at: { x: number; y: number }, dur: number): Segment[] => [{ dur, pose: () => rest(at) }]

const roundTrip = (wait: number) => [...hop(AT_I, AT_H), ...hold(AT_H, wait), ...hop(AT_H, AT_I)]

let queue: Segment[] = []
let start = 0
let raf = 0
let timer: ReturnType<typeof setTimeout> | undefined
let visible = false
let still = true
let io: IntersectionObserver | null = null
let seen = false

function draw(pose: Pose) {
  dot.value?.setAttribute('transform', transform(pose))
}

function frame(now: number) {
  let t = (now - start) / 1000
  while (queue.length && t >= queue[0].dur) {
    t -= queue[0].dur
    start += queue[0].dur * 1000
    const done = queue.shift()!
    if (!queue.length) {
      draw(done.pose(done.dur))
      raf = 0
      schedule()
      return
    }
  }
  draw(queue[0].pose(t))
  raf = requestAnimationFrame(frame)
}

function play(segments: Segment[]) {
  if (still || raf) return
  clearTimeout(timer)
  queue = segments
  start = performance.now()
  raf = requestAnimationFrame(frame)
}

function schedule() {
  clearTimeout(timer)
  if (!props.loop || !visible) return
  timer = setTimeout(() => play(roundTrip(2.6)), 4000)
}

function first() {
  if (seen) return
  seen = true
  clearTimeout(timer)
  timer = setTimeout(() => play(roundTrip(2.2)), 900)
}

function poke() {
  play(roundTrip(1.2))
}

onMounted(() => {
  still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  draw(rest(AT_I))
  if (still || !root.value) return
  const box = root.value.getBoundingClientRect()
  visible = box.bottom > 0 && box.top < innerHeight && box.width > 0
  if (visible) first()
  io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (!visible) return clearTimeout(timer)
    if (raf) return
    if (!seen) first()
    else schedule()
  })
  io.observe(root.value)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(timer)
  io?.disconnect()
})

defineExpose({ poke })
</script>

<template>
  <svg
    ref="root"
    class="hf-wordmark"
    :viewBox="`0 0 ${WORDMARK.width} ${WORDMARK.height}`"
    role="img"
    aria-label="Humanfia"
    :style="{ aspectRatio: `${WORDMARK.width} / ${WORDMARK.height}` }"
    @pointerenter="poke"
  >
    <path class="hf-wordmark-ink" :d="MARK_PATH" />
    <path class="hf-wordmark-ink" :d="WORD_PATH" fill-rule="evenodd" />
    <circle
      ref="dot"
      class="hf-wordmark-dot"
      cx="0"
      cy="0"
      :r="R"
      :transform="`translate(${AT_I.x} ${AT_I.y})`"
    />
  </svg>
</template>

<style scoped>
.hf-wordmark {
  display: block;
  height: var(--hf-wordmark-height, 24px);
  width: auto;
  overflow: visible;
}

.hf-wordmark-ink {
  fill: var(--hf-mark);
}

.hf-wordmark-dot {
  fill: var(--hf-green);
}
</style>
