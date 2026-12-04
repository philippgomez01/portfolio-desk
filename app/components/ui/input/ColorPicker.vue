<!-- @kit gruppe="Inputs / Picker Farbe" zweck="Farbwähler-Fläche (freie Farbe, Palette, optional Alpha) direkt eingebettet." statt="Als Feld im Formular → UiInput type color; mehrere benannte Farben → UiColorGroup; schwebend am Anker → UiInputColorPickerPopover" beispiel="<UiInputColorPicker v-model='color' alpha />" -->
<template>
  <div ref="rootRef" class="ui-input-color-picker" :class="{ 'is-disabled': disabled }">
    <!-- Kopfzeile: Vorher (Reset) → aktuelle Farbe + Hex -->
    <div class="uicp-head">
      <button type="button" class="uicp-chip uicp-chip--before" :class="{ 'is-white': hasPalette }" :style="{ '--c': originalCss } as any" :title="`${L.before} (${originalCss}) – ${L.reset}`" :aria-label="`${L.before}: ${L.reset}`" @click="reset" />
      <span class="uicp-head-arrow" :class="uiText('meta')" aria-hidden="true">→</span>
      <span class="uicp-chip" :class="{ 'is-white': hasPalette }" :style="{ '--c': cssValue } as any" :title="L.after" />
      <code class="uicp-head-hex" :class="uiText('code')">{{ cssValue }}</code>
    </div>

    <SegmentedPicker
      v-if="hasPalette"
      :model-value="view"
      :options="viewOptions"
      @update:model-value="(v: any) => { if (v) view = v }"
    />

    <!-- Palette-Ansicht -->
    <div v-if="hasPalette && view === 'palette'" class="uicp-pal" role="group" :aria-label="L.paletteTitle">
      <div v-for="(row, ri) in paletteRows" :key="row.key" class="uicp-pal-row" role="group" :aria-label="row.label">
        <span class="uicp-pal-name" :class="uiText('small')" :title="row.label">{{ row.label }}</span>
        <div class="uicp-pal-cells">
          <button
            v-for="(c, ci) in row.cells"
            :key="c.level"
            type="button"
            class="uicp-swatch uicp-pal-cell"
            :class="{ 'is-active': c.active, 'is-white': true }"
            :style="{ '--c': c.value } as any"
            :data-row="ri"
            :data-col="ci"
            :title="tintTitle(row.label, c.level)"
            :aria-label="tintTitle(row.label, c.level)"
            :aria-pressed="c.active"
            :disabled="disabled"
            @click="pickPalette(row, c)"
            @keydown="onPalKey($event, ri, ci)"
          />
        </div>
      </div>
      <div v-if="swatches && swatches.length" class="uicp-pal-row uicp-pal-row--more">
        <span class="uicp-pal-name" :class="uiText('meta')">{{ L.more }}</span>
        <div class="uicp-pal-cells uicp-pal-cells--wrap">
          <button
            v-for="(sw, i) in swatches"
            :key="`${sw}-${i}`"
            type="button"
            class="uicp-swatch"
            :class="{ 'is-active': normalize(sw) === normalize(cssValue) }"
            :style="{ '--c': sw } as any"
            :title="sw"
            :aria-label="sw"
            @click="setFromString(sw)"
          />
        </div>
      </div>
    </div>

    <!-- Eigene-Ansicht -->
    <template v-else>
    <!-- Sättigung / Helligkeit -->
    <div
      ref="svRef"
      class="uicp-sv"
      :style="{ backgroundColor: hueHex }"
      role="slider"
      tabindex="0"
      :aria-label="`${L.saturation} / ${L.brightness}`"
      :aria-valuetext="`${L.saturation} ${Math.round(hsva.s)} %, ${L.brightness} ${Math.round(hsva.v)} %`"
      @pointerdown="onSvPointer"
      @keydown="onSvKey"
    >
      <div class="uicp-sv-white" />
      <div class="uicp-sv-black" />
      <span
        class="uicp-sv-thumb"
        :style="{ left: `${hsva.s}%`, top: `${100 - hsva.v}%`, background: solidHex }"
      />
    </div>

    <!-- Hue + Alpha -->
    <div class="uicp-sliders">
      <div
        ref="hueRef"
        class="uicp-slider uicp-hue"
        role="slider"
        tabindex="0"
        :aria-label="L.hue"
        aria-valuemin="0"
        aria-valuemax="360"
        :aria-valuenow="Math.round(hsva.h)"
        @pointerdown="onHuePointer"
        @keydown="(e: KeyboardEvent) => onSliderKey(e, 'h', 360)"
      >
        <span class="uicp-slider-thumb" :style="{ left: `${(hsva.h / 360) * 100}%`, background: hueHex }" />
      </div>
      <div
        v-if="alpha"
        ref="alphaRef"
        class="uicp-slider uicp-alpha"
        role="slider"
        tabindex="0"
        :aria-label="L.alpha"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(hsva.a * 100)"
        @pointerdown="onAlphaPointer"
        @keydown="(e: KeyboardEvent) => onSliderKey(e, 'a', 1)"
      >
        <div class="uicp-alpha-fill" :style="{ background: `linear-gradient(to right, transparent, ${solidHex})` }" />
        <span class="uicp-slider-thumb" :style="{ left: `${hsva.a * 100}%`, background: cssValue }" />
      </div>
    </div>

    <!-- HEX + Pipette -->
    <div class="uicp-hexrow">
      <label class="uicp-f uicp-f--hex">
        <input
          class="uicp-in uicp-in--hex"
          :class="[uiText('small'), { 'is-invalid': hexInvalid }]"
          :value="hexShown"
          spellcheck="false"
          autocomplete="off"
          maxlength="9"
          :disabled="disabled"
          :aria-invalid="hexInvalid || undefined"
          @input="onHexInput(($event.target as HTMLInputElement).value)"
          @keydown.enter.prevent="commitHex"
          @blur="commitHex"
        />
        <span class="uicp-f-label" :class="uiText('meta')">HEX</span>
      </label>
      <button v-if="hasEyeDropper" type="button" class="uicp-eyedrop" :title="L.eyedropper" :aria-label="L.eyedropper" @click="eyedrop">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m2 22 1-1h3l9-9" /><path d="M3 21v-3l9-9" />
          <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
        </svg>
      </button>
    </div>

    <!-- R G B (A) in einer Zeile -->
    <div class="uicp-fields" :class="{ 'has-alpha': alpha }">
      <label v-for="f in rgbFields" :key="f.key" class="uicp-f">
        <input
          class="uicp-in" :class="uiText('small')"
          :value="shown(f.key, f.value)"
          inputmode="numeric"
          autocomplete="off"
          :disabled="disabled"
          :aria-label="f.title"
          @input="onNum(f.key, ($event.target as HTMLInputElement).value)"
          @keydown="onNumKey($event, f.key)"
          @blur="endDraft(f.key)"
        />
        <span class="uicp-f-label" :class="uiText('meta')" :title="f.title">{{ f.label }}</span>
      </label>
    </div>

    <!-- Weitere Werte (zugeklappt): HSL + rgba()-Kopierzeile -->
    <button type="button" class="uicp-more-toggle" :class="uiText('meta')" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
      <span class="uicp-more-caret" :class="{ 'is-open': moreOpen }" aria-hidden="true">▸</span>{{ L.moreValues }}
    </button>
    <template v-if="moreOpen">
      <div class="uicp-fields uicp-fields--hsl">
        <label v-for="f in hslFields" :key="f.key" class="uicp-f">
          <input
            class="uicp-in" :class="uiText('small')"
            :value="shown(f.key, f.value)"
            inputmode="numeric"
            autocomplete="off"
            :disabled="disabled"
            :aria-label="f.title"
            @input="onNum(f.key, ($event.target as HTMLInputElement).value)"
            @keydown="onNumKey($event, f.key)"
            @blur="endDraft(f.key)"
          />
          <span class="uicp-f-label" :class="uiText('meta')" :title="f.title">{{ f.label }}</span>
        </label>
      </div>
      <button type="button" class="uicp-copy" :title="L.copy" @click="copyRgba">
        <code class="uicp-copy-code" :class="uiText('code')">{{ rgbaText }}</code>
        <span class="uicp-copy-hint" :class="uiText('meta')">{{ copied ? L.copied : L.copy }}</span>
      </button>
    </template>

    <!-- Schnellwahl (ohne palette wie bisher) -->
    <div v-if="!hasPalette && swatches && swatches.length" class="uicp-swatches">
      <button
        v-for="(s, i) in swatches"
        :key="`${s}-${i}`"
        type="button"
        class="uicp-swatch"
        :class="{ 'is-active': normalize(s) === normalize(cssValue) }"
        :style="{ '--c': s } as any"
        :title="s"
        :aria-label="s"
        @click="setFromString(s)"
      />
    </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import SegmentedPicker from './SegmentedPicker.vue'
import type { UiColorPaletteEntry, UiColorPalettePick } from '../../../utils/uiColor'
import { UI_COLOR_DEFAULT_TINTS, uiTint, clampNum as clamp, hslToRgb, hsvToRgb, normalizeHex, parseColor, rgbaToCss, rgbaToHex, rgbToHsl, rgbToHsv } from '../../../utils/uiColor'
import { copyText } from '../../../utils/uiClipboard'
import { uiText } from '../../../utils/uiTextRoles'

export interface UiColorPickerLabels {
  before: string; after: string; reset: string; copy: string; copied: string; eyedropper: string
  hue: string; alpha: string; saturation: string; brightness: string
  paletteTitle: string; own: string; more: string; moreValues: string; tintTitle: string
}
export type { UiColorPaletteEntry, UiColorPalettePick }
const DEFAULT_LABELS: UiColorPickerLabels = {
  before: 'Vorher', after: 'Nachher', reset: 'zurücksetzen', copy: 'Kopieren', copied: 'Kopiert', eyedropper: 'Pipette',
  hue: 'Farbton', alpha: 'Deckkraft', saturation: 'Sättigung', brightness: 'Helligkeit',
  paletteTitle: 'Marke', own: 'Eigene', more: 'Weitere', moreValues: 'Weitere Werte', tintTitle: '{n} %',
}

// kit-standard: kontrolliert — Erneute Wahl derselben Farbe meldet `update:modelValue` erneut (Tools wenden sie darauf an) — defineModel würde sie verschlucken.
const props = withDefaults(defineProps<{
  /** Aktuelle Farbe — `#rrggbb`, `#rrggbbaa` oder `rgba(…)`. */
  modelValue: string
  /** Alpha-Regler + A-Feld zeigen, `#RRGGBBAA` emittieren (Alpha < 1). Ohne: immer `#RRGGBB`. */
  alpha?: boolean
  disabled?: boolean
  /** Optionale Palette (Schnellwahl). */
  swatches?: string[]
  /** Farbe für «Vorher» — Default: der Wert beim Öffnen/Mount. */
  original?: string
  /** Benannte Farbvariablen eines Tools mit Abstufungen (100/75/50/25 %). Klick emittiert zusätzlich `pick-palette`. */
  palette?: UiColorPaletteEntry[]
  /** Abschnittstitel der Palette-Ansicht (Default aus `labels.paletteTitle`, «Marke»). */
  paletteLabel?: string
  /** @deprecated ohne Wirkung: Palette-Stufen sind Alpha-Werte, Swatches stehen auf weissem Grund. */
  tintBackdrop?: string
  /** Teilmenge der Texte (Defaults deutsch). */
  labels?: Partial<UiColorPickerLabels>
}>(), {
  modelValue: '#000000', // ui-kit: ok — Datenfarbe (Standardwert eines gespeicherten Felds)
  alpha: false,
  disabled: false,
})

const emit = defineEmits<{ 'update:modelValue': [string]; 'pick-palette': [UiColorPalettePick] }>()
const L = computed(() => ({ ...DEFAULT_LABELS, ...props.labels, ...(props.paletteLabel ? { paletteTitle: props.paletteLabel } : {}) }))

/* ---- Zustand: HSVA ist die Wahrheit (Floats → RGB-Rundung ist stabil) ---- */
const hsva = reactive({ h: 0, s: 0, v: 0, a: 1 })
const drafts = reactive<Record<string, string | null>>({})
const hexDraft = ref<string | null>(null)
const copied = ref(false)

function pad(n: number) { return Math.round(n).toString(16).padStart(2, '0') }
const rgb = computed(() => {
  const c = hsvToRgb(hsva.h, hsva.s, hsva.v)
  return { r: Math.round(c.r), g: Math.round(c.g), b: Math.round(c.b) }
})
const solidHex = computed(() => `#${pad(rgb.value.r)}${pad(rgb.value.g)}${pad(rgb.value.b)}`.toUpperCase())
const hueHex = computed(() => {
  const c = hsvToRgb(hsva.h, 100, 100)
  return `#${pad(c.r)}${pad(c.g)}${pad(c.b)}`
})
const hasPalette = computed(() => !!props.palette && props.palette.length > 0)
// Mit Palette sind Alpha-Werte (`#RRGGBBAA`) erlaubt, auch ohne `alpha` (Stufen < 100 = echte Deckkraft)
const allowA = computed(() => props.alpha || hasPalette.value)
const effA = computed(() => (allowA.value ? hsva.a : 1))
const cssValue = computed(() => (effA.value < 1 ? rgbaToHex({ ...rgb.value, a: effA.value }, true) : solidHex.value))
const rgbaText = computed(() => rgbaToCss({ ...rgb.value, a: effA.value }))
const hsl = computed(() => rgbToHsl(rgb.value.r, rgb.value.g, rgb.value.b))
function normalize(v: string) { return (v || '').replace(/\s+/g, '').toLowerCase() }

const originalValue = ref(props.original ?? props.modelValue)
watch(() => props.original, (v) => { if (v != null) originalValue.value = v })
const originalCss = computed(() => {
  const p = parseColor(originalValue.value)
  if (!p) return '#000000' // ui-kit: ok — Datenfarbe (Standardwert eines gespeicherten Felds)
  return allowA.value && p.a < 1 ? rgbaToHex(p, true) : rgbaToHex(p)
})

/* ---- extern → intern ---- */
function applyString(str: string) {
  const p = parseColor(str)
  if (!p) return false
  const { h, s, v } = rgbToHsv(p.r, p.g, p.b)
  hsva.h = s === 0 ? hsva.h : h // Grau: Farbton behalten, Regler springt nicht
  hsva.s = s
  hsva.v = v
  hsva.a = allowA.value ? p.a : 1
  return true
}
watch(() => props.modelValue, (val) => {
  if (normalize(val) === normalize(cssValue.value)) return
  applyString(val)
}, { immediate: true })

function change() {
  emit('update:modelValue', cssValue.value)
}
function setFromString(str: string) {
  if (applyString(str)) { hexDraft.value = null; change() }
}
function reset() { setFromString(originalCss.value) }

/* ---- Palette ---- */
const rootRef = ref<HTMLElement | null>(null)
const moreOpen = ref(false)
const view = ref<'palette' | 'custom'>('custom')
const viewOptions = computed(() => [{ value: 'palette', label: L.value.paletteTitle }, { value: 'custom', label: L.value.own }])
interface PalCell { level: number; value: string; active: boolean }
interface PalRow { key: string; label: string; cells: PalCell[] }
const paletteRows = computed<PalRow[]>(() => {
  const out: PalRow[] = []
  for (const e of props.palette ?? []) {
    const levels = e.tints === false ? [100] : (e.tints && e.tints.length ? e.tints : UI_COLOR_DEFAULT_TINTS)
    const cells: PalCell[] = []
    for (const level of levels) {
      const value = uiTint(e.value, level, { alpha: true })
      if (value) cells.push({ level, value, active: normalize(value) === normalize(cssValue.value) })
    }
    out.push({ key: e.key, label: e.label, cells })
  }
  return out
})
function tintTitle(label: string, level: number) {
  return `${label} · ${L.value.tintTitle.replace('{n}', String(level))}`
}
function isPaletteColor(v: string) {
  const n = normalize(v)
  return paletteRows.value.some(r => r.cells.some(c => normalize(c.value) === n))
}
// Startansicht: mit Palette IMMER «Marke» (Eigene ist ein Klick entfernt), ohne Palette Eigene.
view.value = hasPalette.value ? 'palette' : 'custom'
function pickPalette(row: PalRow, c: PalCell) {
  if (props.disabled) return
  if (applyString(c.value)) {
    hexDraft.value = null
    change()
    emit('pick-palette', { key: row.key, label: row.label, level: c.level, value: c.value })
  }
}
function onPalKey(e: KeyboardEvent, ri: number, ci: number) {
  const d: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }
  const m = d[e.key]
  if (!m) return
  e.preventDefault()
  const row = paletteRows.value[ri + m[0]]
  const col = Math.min(Math.max(ci + m[1], 0), (row?.cells.length ?? 1) - 1)
  if (!row) return
  rootRef.value?.querySelector<HTMLElement>(`.uicp-pal-cell[data-row="${ri + m[0]}"][data-col="${col}"]`)?.focus()
}

/* ---- HEX ---- */
const hexShown = computed(() => hexDraft.value ?? cssValue.value)
const hexInvalid = computed(() => hexDraft.value !== null && normalizeHex(hexDraft.value, allowA.value) === null)
function onHexInput(v: string) {
  hexDraft.value = v
  const n = normalizeHex(v, allowA.value)
  if (n && applyString(n)) change()
}
function commitHex() {
  const n = hexDraft.value === null ? null : normalizeHex(hexDraft.value, allowA.value)
  if (n && applyString(n)) change()
  hexDraft.value = null
}

/* ---- Zahlenfelder R G B (A) · H S L ---- */
type FieldKey = 'r' | 'g' | 'b' | 'a' | 'hh' | 'ss' | 'll'
const RANGE: Record<FieldKey, [number, number]> = { r: [0, 255], g: [0, 255], b: [0, 255], a: [0, 100], hh: [0, 360], ss: [0, 100], ll: [0, 100] }
const rgbFields = computed(() => {
  const f: { key: FieldKey; label: string; title: string; value: number }[] = [
    { key: 'r' as const, label: 'R', title: 'Rot', value: rgb.value.r },
    { key: 'g' as const, label: 'G', title: 'Grün', value: rgb.value.g },
    { key: 'b' as const, label: 'B', title: 'Blau', value: rgb.value.b },
  ]
  if (props.alpha) f.push({ key: 'a' as const, label: 'A %', title: `${L.value.alpha} (0–100 %)`, value: Math.round(hsva.a * 100) })
  return f
})
const hslFields = computed(() => [
  { key: 'hh' as const, label: 'H °', title: L.value.hue, value: Math.round(hsl.value.h) },
  { key: 'ss' as const, label: 'S %', title: L.value.saturation, value: Math.round(hsl.value.s) },
  { key: 'll' as const, label: 'L %', title: 'Helligkeit (HSL)', value: Math.round(hsl.value.l) },
])
function shown(key: FieldKey, value: number) { return drafts[key] ?? String(value) }
function endDraft(key: FieldKey) { drafts[key] = null }
function setField(key: FieldKey, n: number) {
  const [lo, hi] = RANGE[key]
  const v = clamp(n, lo, hi)
  if (key === 'a') { hsva.a = v / 100; change(); return }
  let c: { r: number; g: number; b: number }
  if (key === 'r' || key === 'g' || key === 'b') {
    c = { ...rgb.value, [key]: v }
  } else {
    c = hslToRgb(key === 'hh' ? v : hsl.value.h, key === 'ss' ? v : hsl.value.s, key === 'll' ? v : hsl.value.l)
  }
  const hv = rgbToHsv(c.r, c.g, c.b)
  hsva.h = key === 'hh' ? v : (hv.s === 0 ? hsva.h : hv.h)
  hsva.s = hv.s
  hsva.v = hv.v
  change()
}
function onNum(key: FieldKey, raw: string) {
  drafts[key] = raw
  if (!/^\d{1,3}$/.test(raw.trim())) return
  setField(key, parseInt(raw, 10))
}
function onNumKey(e: KeyboardEvent, key: FieldKey) {
  if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
  e.preventDefault()
  const cur = key === 'r' ? rgb.value.r : key === 'g' ? rgb.value.g : key === 'b' ? rgb.value.b
    : key === 'a' ? Math.round(hsva.a * 100) : key === 'hh' ? Math.round(hsl.value.h) : key === 'ss' ? Math.round(hsl.value.s) : Math.round(hsl.value.l)
  drafts[key] = null
  setField(key, cur + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1))
}

/* ---- Zeiger (Maus/Touch) ---- */
const svRef = ref<HTMLElement | null>(null)
const hueRef = ref<HTMLElement | null>(null)
const alphaRef = ref<HTMLElement | null>(null)
let cleanup: (() => void) | null = null

function drag(target: HTMLElement | null, apply: (x: number, y: number) => void, e: PointerEvent) {
  if (props.disabled || !target) return
  e.preventDefault()
  const rect = target.getBoundingClientRect()
  const move = (ev: PointerEvent) => {
    apply(clamp((ev.clientX - rect.left) / rect.width, 0, 1), clamp((ev.clientY - rect.top) / rect.height, 0, 1))
    hexDraft.value = null
    change()
  }
  move(e)
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
    cleanup = null
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  cleanup = up
  target.focus({ preventScroll: true })
}
function onSvPointer(e: PointerEvent) { drag(svRef.value, (x, y) => { hsva.s = x * 100; hsva.v = (1 - y) * 100 }, e) }
function onHuePointer(e: PointerEvent) { drag(hueRef.value, (x) => { hsva.h = x * 360 }, e) }
function onAlphaPointer(e: PointerEvent) { drag(alphaRef.value, (x) => { hsva.a = x }, e) }
onBeforeUnmount(() => cleanup?.())

/* ---- Tastatur auf Fläche/Reglern ---- */
function onSvKey(e: KeyboardEvent) {
  const step = e.shiftKey ? 10 : 1
  const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
  const m = d[e.key]
  if (!m || props.disabled) return
  e.preventDefault()
  hsva.s = clamp(hsva.s + m[0], 0, 100)
  hsva.v = clamp(hsva.v + m[1], 0, 100)
  hexDraft.value = null
  change()
}
function onSliderKey(e: KeyboardEvent, key: 'h' | 'a', max: number) {
  if (props.disabled) return
  const step = (e.shiftKey ? 10 : 1) * (max / 100) * (key === 'h' ? 3.6 : 1)
  let v = hsva[key]
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v += step
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v -= step
  else if (e.key === 'Home') v = 0
  else if (e.key === 'End') v = max
  else return
  e.preventDefault()
  hsva[key] = clamp(v, 0, max)
  hexDraft.value = null
  change()
}

/* ---- Kopieren ---- */
let copiedTimer: ReturnType<typeof setTimeout> | null = null
async function copyRgba() {
  try { await copyText(rgbaText.value) } catch { return }
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = false }, 1500)
}

/* ---- Pipette (Chromium) ---- */
const hasEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window
async function eyedrop() {
  try {
    // EyeDropper fehlt je nach TS-/lib.dom-Version im Typ — Cast statt @ts-expect-error (sonst «unused directive», wo es ihn gibt)
    const Ctor = (window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex?: string }> } }).EyeDropper
    const r = await new Ctor().open()
    if (r?.sRGBHex) setFromString(r.sRGBHex)
  } catch { /* abgebrochen */ }
}
</script>

<style scoped>
.ui-input-color-picker {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  width: 100%;
  user-select: none;
  -webkit-user-select: none;
}
.ui-input-color-picker.is-disabled { opacity: 0.55; pointer-events: none; }

/* ---- SV-Fläche ---- */
.uicp-sv {
  position: relative;
  width: 100%;
  aspect-ratio: 5 / 3;
  border-radius: var(--radius-m);
  overflow: hidden;
  cursor: crosshair;
  touch-action: none;
  outline: none;
  box-shadow: inset 0 0 0 1px var(--neu-25);
}
.uicp-sv:focus-visible,
.uicp-slider:focus-visible { box-shadow: 0 0 0 2px var(--pri); }
.uicp-sv-white,
.uicp-sv-black { position: absolute; inset: 0; }
.uicp-sv-white { background: linear-gradient(to right, #fff, transparent); } /* ui-kit: ok — Farbraum des Wählers */
.uicp-sv-black { background: linear-gradient(to top, #000, transparent); } /* ui-kit: ok — Farbraum des Wählers */
.uicp-sv-thumb {
  position: absolute;
  width: 16px; height: 16px;
  border-radius: 50%;
  border: 2px solid #fff; /* ui-kit: ok — Griff auf beliebiger Farbe */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), var(--shadow-s); /* ui-kit: ok — Griff auf beliebiger Farbe */
  transform: translate(-50%, -50%);
  pointer-events: none;
}

/* ---- Regler ---- */
.uicp-sliders { display: flex; flex-direction: column; gap: var(--space-xs); }
.uicp-slider {
  position: relative;
  height: 16px;
  border-radius: var(--radius-pill);
  cursor: pointer;
  touch-action: none;
  outline: none;
  box-shadow: inset 0 0 0 1px var(--neu-25);
}
.uicp-hue {
  background: linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%); /* ui-kit: ok — Farbton-Spektrum */
}
.uicp-alpha,
.uicp-swatch {
  background-image:
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%),
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 4px 4px;
}
.uicp-alpha-fill { position: absolute; inset: 0; border-radius: inherit; }
.uicp-slider-thumb {
  position: absolute;
  top: 50%;
  width: 18px; height: 18px;
  border-radius: 50%;
  border: 2px solid #fff; /* ui-kit: ok — Griff auf beliebiger Farbe */
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), var(--shadow-s); /* ui-kit: ok — Griff auf beliebiger Farbe */
  transform: translate(-50%, -50%);
  pointer-events: none;
}

/* ---- Kopfzeile ---- */
.uicp-head { display: flex; align-items: center; gap: var(--spacing-xs); min-height: 24px; }
.uicp-head-arrow { color: var(--neu); }
.uicp-head-hex { margin-left: var(--spacing-xs); font-family: var(--font-code); color: var(--neu); user-select: text; -webkit-user-select: text; }
.uicp-chip {
  position: relative;
  width: 24px; height: 24px;
  padding: 0; border: 0;
  border-radius: var(--radius-s);
  background-image:
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%),
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 4px 4px;
  overflow: hidden;
}
.uicp-chip::after {
  content: '';
  position: absolute; inset: 0;
  background: var(--c, transparent);
  box-shadow: inset 0 0 0 1px var(--neu-25);
  border-radius: inherit;
}
.uicp-chip--before { cursor: pointer; }
.uicp-chip--before:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }

/* ---- Palette-Ansicht ---- */
.uicp-pal { display: flex; flex-direction: column; gap: var(--spacing-xs); }
.uicp-pal-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs); }
.uicp-pal-name { flex: 1; min-width: 0; color: var(--neu); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.uicp-pal-row--more .uicp-pal-name { color: var(--neu); }
.uicp-pal-cells { display: grid; grid-template-columns: repeat(4, 32px); gap: var(--spacing-xs); }
.uicp-pal-cells--wrap { display: flex; flex-wrap: wrap; justify-content: flex-end; max-width: 60%; }
.uicp-pal-cell { width: 32px; height: 32px; }
.uicp-pal-cell.is-white,
.uicp-chip.is-white { background-image: none; background-color: var(--ui-color-backdrop, var(--on-media)); }

/* ---- HEX-Zeile + Pipette ---- */
.uicp-hexrow { display: flex; align-items: flex-start; gap: var(--space-xs); }
.uicp-hexrow .uicp-f--hex { flex: 1; }

/* ---- Weitere Werte ---- */
.uicp-more-toggle {
  display: inline-flex; align-items: center; gap: var(--spacing-xs);
  align-self: flex-start;
  padding: 2px 0;
  border: 0; background: transparent; cursor: pointer; color: var(--neu);
}
.uicp-more-toggle:hover { color: var(--neu); }
.uicp-more-toggle:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.uicp-more-caret { display: inline-block; transition: transform var(--dur-s) var(--ease); }
.uicp-more-caret.is-open { transform: rotate(90deg); }
.uicp-eyedrop {
  flex-shrink: 0;
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px;
  border-radius: var(--radius-s);
  border: 1px solid var(--neu-25);
  background: var(--bg-base);
  color: var(--neu);
  cursor: pointer;
  transition: color var(--dur-s) var(--ease), border-color var(--dur-s) var(--ease);
}
.uicp-eyedrop:hover { color: var(--neu); border-color: var(--neu); }

/* ---- Felder ---- */
.uicp-fields { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--spacing-xs); }
.uicp-fields.has-alpha { grid-template-columns: repeat(4, 1fr); }
.uicp-fields--hsl { grid-template-columns: repeat(3, 1fr); }
.uicp-f { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.uicp-f-label {
  order: 2;
  text-align: center;
  color: var(--neu);
}
.uicp-in {
  width: 100%;
  min-width: 0;
  height: 34px;
  padding: 0 var(--spacing-xs);
  text-align: center;
  font-family: var(--font-code);
  color: var(--neu);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  background: var(--sur);
  outline: none;
  transition: border-color var(--dur-s) var(--ease), box-shadow var(--dur-s) var(--ease);
}
.uicp-in--hex { text-transform: uppercase; }
.uicp-in:focus {
  border-color: var(--pri);
  box-shadow: 0 0 0 3px var(--pri-25);
}
.uicp-in.is-invalid { border-color: var(--error); color: var(--error); }

/* ---- rgba()-Zeile ---- */
.uicp-copy {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs);
  width: 100%;
  min-height: 32px;
  padding: 0 var(--space-xs);
  border: 1px dashed var(--neu-25);
  border-radius: var(--radius-s);
  background: transparent;
  cursor: pointer;
  color: var(--neu);
}
.uicp-copy:hover { background: var(--fill-hover); }
.uicp-copy:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.uicp-copy-code { font-family: var(--font-code); user-select: text; -webkit-user-select: text; }
.uicp-copy-hint { color: var(--neu); }

/* ---- Palette ---- */
.uicp-swatches { display: flex; flex-wrap: wrap; gap: var(--spacing-xs); }
.uicp-swatch {
  position: relative;
  width: 26px; height: 26px;
  border-radius: var(--radius-s);
  border: 0;
  padding: 0;
  cursor: pointer;
  transition: transform var(--dur-s) var(--ease);
}
.uicp-swatch::after {
  content: '';
  position: absolute; inset: 0;
  border-radius: inherit;
  background: var(--c, transparent);
  box-shadow: inset 0 0 0 1px var(--neu-25);
}
.uicp-swatch:hover { transform: scale(1.12); }
.uicp-swatch:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.uicp-swatch.is-active { box-shadow: 0 0 0 2px var(--sur), 0 0 0 4px var(--pri); }
</style>
