<!-- @kit gruppe="Diagramme / Charts" zweck="Liniendiagramm, mehrere Serien, optional mit Fläche und Punkt am letzten Wert." statt="Kleiner Verlauf in Zeile/Kachel → UiSparkline; Anteile → UiDonutChart / UiStackedBar; Balken → UiBarChart" beispiel="<UiLineChart :series='[{ label: `Umsatz`, values: [3, 5, 4, 8] }]' :labels='[`Q1`, `Q2`, `Q3`, `Q4`]' fill />" -->
<template>
  <div class="ui-linechart">
    <div class="chart-area" :style="{ height: `${height}px` }">
      <span class="y-label y-max" :class="uiText('meta')">{{ fmt(yMax) }}</span>
      <span class="y-label y-min" :class="uiText('meta')">{{ fmt(yMin) }}</span>
      <svg class="chart-svg" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
        <line v-for="g in 3" :key="g" x1="0" :y1="gridY(g)" :x2="W" :y2="gridY(g)" class="grid-line" vector-effect="non-scaling-stroke" />
        <template v-for="(s, si) in series" :key="`${s.label}-${si}`">
          <polygon
            v-if="fill && s.values.length > 1"
            :points="areaPoints(s.values)"
            :fill="seriesColor(s, si)"
            fill-opacity="0.08"
            stroke="none"
          />
          <polyline
            v-if="s.values.length"
            :points="linePoints(s.values)"
            fill="none"
            :stroke="seriesColor(s, si)"
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
          <circle
            v-if="showDots && s.values.length"
            :cx="lastPoint(s.values).x"
            :cy="lastPoint(s.values).y"
            r="2.5"
            :fill="seriesColor(s, si)"
          />
        </template>
      </svg>
    </div>
    <div v-if="visibleLabels.length" class="x-labels">
      <span v-for="(l, i) in visibleLabels" :key="`${l}-${i}`" class="x-label" :class="uiText('meta')">{{ l }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { uiChartVar } from '../../utils/uiTone'
import { uiChartPoint } from '../../utils/uiChart'
import { uiText } from '../../utils/uiTextRoles'
// Liniendiagramm, mehrserien-fähig. Serien ohne Farbe bekommen zyklisch
// --pri..4. Y-Normalisierung über alle Serien (baselineZero: Skala ab 0).
// `fill` legt eine dezente Fläche unter jede Linie, `showDots` markiert den
// letzten Wert. 3 Grid-Lines + kleine Y-Min/Max-Beschriftung.
export interface LineSeries {
  label: string
  values: number[]
  color?: string
}

const props = withDefaults(defineProps<{
  series: LineSeries[]
  /** x-Beschriftungen; bei vielen werden nur erste/mittlere/letzte gerendert */
  labels?: string[]
  /** Höhe der Chartfläche in px */
  height?: number
  /** Dezente Flächenfüllung unter der Linie */
  fill?: boolean
  /** Punkt am letzten Wert jeder Serie */
  showDots?: boolean
  /** Y-Skala bei 0 beginnen (sofern keine negativen Werte) */
  baselineZero?: boolean
}>(), {
  labels: () => [],
  height: 200,
  fill: true,
  showDots: false,
  baselineZero: true,
})

const W = 100
const H = 100

const allValues = computed(() => props.series.flatMap(s => s.values))

const yMin = computed(() => {
  if (!allValues.value.length) return 0
  const min = Math.min(...allValues.value)
  return props.baselineZero ? Math.min(0, min) : min
})

const yMax = computed(() => {
  if (!allValues.value.length) return 1
  return Math.max(...allValues.value)
})

function seriesColor(s: LineSeries, i: number) {
  return s.color || uiChartVar(i)
}

function pointAt(values: number[], i: number) {
  return uiChartPoint(values[i] ?? 0, i, values.length, { width: W, height: H, min: yMin.value, max: yMax.value, singleX: W / 2 })
}

function linePoints(values: number[]) {
  return values.map((_, i) => {
    const p = pointAt(values, i)
    return `${p.x.toFixed(2)},${p.y.toFixed(2)}`
  }).join(' ')
}

function areaPoints(values: number[]) {
  return `0,${H} ${linePoints(values)} ${W},${H}`
}

function lastPoint(values: number[]) {
  return pointAt(values, values.length - 1)
}

function gridY(g: number) {
  return (g * H) / 4
}

const visibleLabels = computed(() => {
  const l = props.labels
  if (!l.length) return []
  if (l.length <= 3) return l
  return [l[0]!, l[Math.floor(l.length / 2)]!, l[l.length - 1]!]
})

function fmt(v: number) {
  if (Math.abs(v) >= 10000) return `${Math.round(v / 1000)}k`
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}
</script>

<style scoped>
.ui-linechart {
  width: 100%;
  min-width: 0;
}
.chart-area {
  position: relative;
}
.chart-svg {
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
}
.grid-line {
  stroke: var(--neu-25);
  stroke-width: 1;
  opacity: 0.6;
}
.y-label {
  position: absolute;
  left: 0;
  color: var(--neu);
  font-variant-numeric: tabular-nums;
  line-height: var(--lh-none);
  pointer-events: none;
}
.y-max { top: var(--space-xxxs); }
.y-min { bottom: var(--space-xxxs); }
.x-labels {
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-xxxs);
}
.x-label {
  color: var(--neu);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.x-label:first-child { text-align: left; }
.x-label:last-child { text-align: right; }
</style>
