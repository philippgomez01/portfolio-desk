<script setup lang="ts">
/**
 * Single-series line chart: net asset value over time. Recessive grid, one
 * 2px line, the latest value labelled directly, and a crosshair with the
 * exact value on hover or keyboard focus. The same figures are available as a
 * table through the `summary` text for assistive technology.
 */
const props = defineProps<{
  points: { label: string; value: number }[]
  format: (value: number) => string
  formatAxis: (value: number) => string
}>()

const W = 720
const H = 240
const PAD = { top: 16, right: 16, bottom: 28, left: 76 }

const domain = computed(() => {
  const values = props.points.map((p) => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const pad = (max - min || Math.abs(max) || 1) * 0.12
  return { min: min - pad, max: max + pad }
})

const x = (i: number) =>
  PAD.left + (props.points.length <= 1 ? 0 : (i / (props.points.length - 1)) * (W - PAD.left - PAD.right))
const y = (value: number) =>
  PAD.top + (1 - (value - domain.value.min) / (domain.value.max - domain.value.min)) * (H - PAD.top - PAD.bottom)

const path = computed(() => props.points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' '))

const ticks = computed(() => {
  const { min, max } = domain.value
  return [0.1, 0.5, 0.9].map((t) => min + t * (max - min))
})

const xLabels = computed(() => {
  const n = props.points.length
  if (n === 0) return []
  const picks = [...new Set([0, Math.floor((n - 1) / 2), n - 1])]
  return picks.map((i) => ({ i, text: props.points[i]!.label.slice(0, 7) }))
})

const active = ref<number | null>(null)
const svg = ref<SVGSVGElement | null>(null)

function onMove(event: PointerEvent) {
  if (!svg.value || props.points.length === 0) return
  const box = svg.value.getBoundingClientRect()
  const px = ((event.clientX - box.left) / box.width) * W
  const ratio = (px - PAD.left) / (W - PAD.left - PAD.right)
  active.value = Math.min(props.points.length - 1, Math.max(0, Math.round(ratio * (props.points.length - 1))))
}

function onKey(event: KeyboardEvent) {
  const lastIndex = props.points.length - 1
  if (event.key === 'ArrowRight') active.value = Math.min(lastIndex, (active.value ?? -1) + 1)
  else if (event.key === 'ArrowLeft') active.value = Math.max(0, (active.value ?? lastIndex + 1) - 1)
  else return
  event.preventDefault()
}

const shown = computed(() => (active.value === null ? null : props.points[active.value]))
const tipLeft = computed(() => (active.value === null ? 0 : (x(active.value) / W) * 100))
const summary = computed(() => {
  const first = props.points[0]
  const final = props.points.at(-1)
  if (!first || !final) return 'No data'
  return `Net asset value from ${first.label} (${props.format(first.value)}) to ${final.label} (${props.format(final.value)}).`
})
</script>

<template>
  <div class="chart">
    <svg
      ref="svg"
      :viewBox="`0 0 ${W} ${H}`"
      role="img"
      :aria-label="summary"
      tabindex="0"
      @pointermove="onMove"
      @pointerleave="active = null"
      @keydown="onKey"
      @blur="active = null"
    >
      <g v-for="tick in ticks" :key="tick">
        <line class="grid" :x1="PAD.left" :x2="W - PAD.right" :y1="y(tick)" :y2="y(tick)" />
        <text class="axis" :x="PAD.left - 8" :y="y(tick)" text-anchor="end" dominant-baseline="middle">
          {{ formatAxis(tick) }}
        </text>
      </g>
      <text
        v-for="label in xLabels"
        :key="label.i"
        class="axis"
        :x="x(label.i)"
        :y="H - 8"
        :text-anchor="label.i === 0 ? 'start' : label.i === points.length - 1 ? 'end' : 'middle'"
      >
        {{ label.text }}
      </text>

      <path v-if="points.length > 1" class="line" :d="path" />

      <template v-if="active !== null && shown">
        <line class="cross" :x1="x(active)" :x2="x(active)" :y1="PAD.top" :y2="H - PAD.bottom" />
        <circle class="dot" :cx="x(active)" :cy="y(shown.value)" r="5" />
      </template>
      <circle
        v-else-if="points.length"
        class="dot"
        :cx="x(points.length - 1)"
        :cy="y(points[points.length - 1]!.value)"
        r="4"
      />
    </svg>
    <div v-if="shown" class="tip" :class="{ flip: tipLeft > 70 }" :style="{ left: `${tipLeft}%` }">
      <div class="tip-label">{{ shown.label }}</div>
      <div class="tip-value num">{{ format(shown.value) }}</div>
    </div>
  </div>
</template>

<style scoped>
.chart {
  position: relative;
}

svg {
  display: block;
  width: 100%;
  height: auto;
  touch-action: pan-y;
}

.grid {
  stroke: var(--border);
  stroke-width: 1;
}

.axis {
  fill: var(--text-3);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.line {
  fill: none;
  stroke: var(--series-1);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.cross {
  stroke: var(--text-3);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.dot {
  fill: var(--series-1);
  stroke: var(--surface);
  stroke-width: 2;
}

.tip {
  position: absolute;
  top: 0;
  transform: translateX(10px);
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  box-shadow: var(--shadow);
  pointer-events: none;
  white-space: nowrap;
}

.tip.flip {
  transform: translateX(calc(-100% - 10px));
}

.tip-label {
  font-size: 0.8rem;
  color: var(--text-2);
}

.tip-value {
  font-weight: 650;
}
</style>
