<!-- @kit gruppe="Inputs / SegmentedPicker" zweck="Wenige Optionen als Umschalter (rail) oder als wählbare Pillen (chips, mit multiple mehrfach)." statt="rail: Wahl ändert, was darunter steht (Felder, Ansicht, Filter). chips: nur Wert setzen, ohne Wechsel (= Radio-/Check-Pillen). rail + multiple nicht verwenden." auch="Navigation / Tabs|Umschalter: Wahl ändert, was darunter steht (rail)" beispiel="<UiInputSegmentedPicker v-model='view' :options='[{ value: `list`, label: `Liste` }, { value: `grid`, label: `Raster` }]' />" -->
<template>
  <div class="ui-input-segmented-picker sp-wrap">
    <!-- Labels above (e.g. Schlecht / Gut) -->
    <div v-if="labelStart || labelEnd" class="sp-extremes">
      <span class="sp-extreme" :class="uiText('hint')">{{ labelStart }}</span>
      <span class="sp-extreme" :class="uiText('hint')">{{ labelEnd }}</span>
    </div>

    <!-- Chips variant (wrapping pills) -->
    <div v-if="variant === 'chips'" class="sp-chips">
      <button
        v-for="opt in allOptions" :key="opt.value"
        type="button"
        class="sp-chip"
        :class="[{ 'active is-active': isActive(opt.value) }, isActive(opt.value) ? uiText('small-strong') : uiText('small')]"
        @click="pick(opt.value)"
        :disabled="disabled || opt.disabled"
        :title="opt.title ?? opt.label"
      ><slot name="option" :option="opt" :active="isActive(opt.value)"><img v-if="opt.image" class="sp-img" :src="opt.image" :alt="opt.imageAlt ?? ''" loading="lazy" />{{ opt.label }}</slot><span v-if="hasCount(opt)" class="sp-count" :class="uiText('meta-strong')">{{ opt.count }}</span></button>
      <button v-if="allowAdd && !adding" type="button" class="sp-chip sp-chip-add" :class="uiText('intro')" :disabled="disabled" @click="startAdd">+</button>
    </div>

    <!-- Rail variant (connected segmented control) — the one look every
         switcher in the app uses: bordered track, active segment an inset
         pill in the brand colour. For single-select, the active pill and a
         faint 25%-primary hover "shadow" are floating layers that slide
         between segments (measured in px, animated via transform+width)
         instead of each button owning its own flat background — that's what
         makes the hover shadow visibly split off the active pill and glide
         to whichever segment the pointer is over, then glide back (or to the
         newly clicked segment) instead of just popping in/out. -->
    <div v-else ref="groupEl" class="sp-group" :class="{ 'is-multiple': multiple }" @mouseleave="hoveredValue = null">
      <template v-if="!multiple">
        <span
          class="sp-pill sp-hover-pill"
          :style="{ transform: `translateX(${hoverRect.left}px)`, width: hoverRect.width + 'px', opacity: ready && hoverFound && hoveredValue !== null && hoveredValue !== currentActiveValue ? 1 : 0 }"
        />
        <span
          class="sp-pill sp-active-pill"
          :style="{ transform: `translateX(${activeRect.left}px)`, width: activeRect.width + 'px', opacity: ready && activeFound && currentActiveValue !== null ? 1 : 0 }"
        />
      </template>
      <button
        v-for="opt in allOptions" :key="opt.value"
        type="button"
        :ref="(el: unknown) => setBtnEl(el as HTMLButtonElement | null, opt.value)"
        class="sp-btn"
        :class="[{ 'active is-active': isActive(opt.value), 'icon-only': (opt.icon || opt.image) && !opt.label && !$slots.option }, isActive(opt.value) ? uiText('small-strong') : uiText('small')]"
        :disabled="disabled || opt.disabled"
        :title="opt.title ?? opt.label"
        @mouseenter="!disabled && !opt.disabled && (hoveredValue = opt.value)"
        @click="pick(opt.value)"
      ><slot name="option" :option="opt" :active="isActive(opt.value)"><img v-if="opt.image" class="sp-img" :src="opt.image" :alt="opt.imageAlt ?? ''" loading="lazy" /><UiIcon v-if="opt.icon" :name="opt.icon" :size="14" /><template v-if="opt.label">{{ opt.label }}</template></slot><span v-if="hasCount(opt)" class="sp-count" :class="uiText('meta-strong')">{{ opt.count }}</span></button>

      <button v-if="allowAdd && !adding" type="button" class="sp-btn sp-add-btn" :class="uiText('intro')" title="Hinzufügen" :disabled="disabled" @click="startAdd">+</button>
    </div>

    <!-- Inline add row -->
    <div v-if="adding" class="sp-add-row">
      <input
        ref="addInputRef"
        v-model="newLabel"
        class="sp-add-input" :class="uiText('small')"
        placeholder="Name…"
        @keydown.enter="confirmAdd"
        @keydown.escape="cancelAdd"
      />
      <button type="button" class="sp-add-ok" :class="uiText('meta-strong')" @click="confirmAdd">OK</button>
      <button type="button" class="sp-add-cancel" :class="uiText('meta')" @click="cancelAdd">✕</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { uiText } from '../../../utils/uiTextRoles'

interface Option {
  value: string
  label: string
  disabled?: boolean
  title?: string
  icon?: string
  count?: number | string
  /** Bild (z.B. Netzwerk-Logo) vor dem Label; ohne Label = reines Bild-Segment (`title` = Tooltip/Beschriftung) */
  image?: string
  /** alt-Text des Bildes (Default leer = dekorativ, das Label benennt) */
  imageAlt?: string
}

function hasCount(o: Option): boolean {
  return o.count !== undefined && o.count !== null && o.count !== ''
}

// kit-standard: kontrolliert — Klick auf die aktive Option meldet erneut (u. a. die Chat-Abschnitte im Dock reagieren darauf), Anzeige ohne Listener bleibt beim Prop (Test).
const props = withDefaults(defineProps<{
  modelValue: string | string[] | null
  options: Option[]
  extraOptions?: Option[]
  labelStart?: string
  labelEnd?: string
  allowAdd?: boolean
  allowClear?: boolean
  multiple?: boolean
  variant?: 'rail' | 'chips'
  /** Ganze Komponente sperren (zusätzlich zu `disabled` je Option). */
  disabled?: boolean
}>(), {
  extraOptions: () => [],
  allowAdd: false,
  allowClear: false,
  multiple: false,
  variant: 'rail',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | string[] | null]
  'add': [opt: Option]
}>()

const allOptions = computed(() => [...props.options, ...props.extraOptions])

function isActive(optValue: string): boolean {
  if (props.multiple) return Array.isArray(props.modelValue) && props.modelValue.includes(optValue)
  return props.modelValue === optValue
}

function pick(value: string) {
  if (props.disabled) return
  if (props.multiple) {
    const cur = Array.isArray(props.modelValue) ? [...props.modelValue] : []
    const idx = cur.indexOf(value)
    if (idx >= 0) cur.splice(idx, 1)
    else cur.push(value)
    emit('update:modelValue', cur)
  } else if (props.allowClear && props.modelValue === value) {
    emit('update:modelValue', null)
  } else {
    emit('update:modelValue', value)
  }
}

// ── Sliding active/hover pill (rail, single-select only) ──────────────────
// Keyed by option value (not index): when a keyed button unmounts, Vue calls its
// ref with null AFTER the surviving buttons registered — an index map would let
// the late null wipe the neighbour that took over the slot.
const btnEls = new Map<string, HTMLButtonElement>()
function setBtnEl(el: HTMLButtonElement | null, value: string) {
  if (el) btnEls.set(value, el)
  else btnEls.delete(value)
}

const currentActiveValue = computed(() => (props.multiple || Array.isArray(props.modelValue) ? null : props.modelValue))

const hoveredValue = ref<string | null>(null)
const activeRect = ref({ left: 0, width: 0 })
const hoverRect = ref({ left: 0, width: 0 })
const ready = ref(false)

function rectFor(value: string | null): { left: number; width: number } | null {
  if (value === null) return null
  const el = btnEls.get(value)
  if (!el || !el.isConnected) return null
  return { left: el.offsetLeft, width: el.offsetWidth }
}

// No element for the value (not in the options) → pill is hidden, not left behind.
const activeFound = ref(false)
const hoverFound = ref(false)

function syncActiveRect() {
  const r = rectFor(currentActiveValue.value)
  activeFound.value = !!r
  if (r) activeRect.value = r
  if (!hoveredValue.value) hoverRect.value = activeRect.value
}

function syncHoverRect() {
  const r = hoveredValue.value ? rectFor(hoveredValue.value) : null
  hoverFound.value = !!r
  hoverRect.value = r ?? activeRect.value
}

watch(() => props.modelValue, () => nextTick(syncActiveRect))
watch(hoveredValue, () => syncHoverRect())
watch(allOptions, () => nextTick(() => { remeasure(); observeAll() }), { deep: true })

const groupEl = ref<HTMLElement | null>(null)
let resizeObs: ResizeObserver | null = null

function remeasure() {
  syncActiveRect()
  syncHoverRect()
}

// Layout is not final at mount (webfont still loading, card animating open):
// observe the track and every segment so the pill always follows the real width.
function observeAll() {
  if (!resizeObs) return
  resizeObs.disconnect()
  if (groupEl.value) resizeObs.observe(groupEl.value)
  for (const el of btnEls.values()) resizeObs.observe(el)
}

onMounted(() => {
  nextTick(() => {
    syncActiveRect()
    ready.value = true
    observeAll()
  })
  if (typeof ResizeObserver !== 'undefined') {
    resizeObs = new ResizeObserver(() => remeasure())
    observeAll()
  } else {
    window.addEventListener('resize', remeasure)
  }
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => remeasure()).catch(() => {})
  }
})
onBeforeUnmount(() => {
  resizeObs?.disconnect()
  resizeObs = null
  window.removeEventListener('resize', remeasure)
})

const adding = ref(false)
const newLabel = ref('')
const addInputRef = ref<HTMLInputElement | null>(null)

function startAdd() {
  adding.value = true
  newLabel.value = ''
  nextTick(() => addInputRef.value?.focus())
}

function confirmAdd() {
  const label = newLabel.value.trim()
  if (!label) { cancelAdd(); return }
  const value = `custom_${label.toLowerCase().replace(/\s+/g, '_')}`
  emit('add', { value, label })
  cancelAdd()
}

function cancelAdd() {
  adding.value = false
  newLabel.value = ''
}
</script>

<style scoped>
.sp-wrap { display: flex; flex-direction: column; gap: var(--space-xxs); }

/* Chips variant */
.sp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-xs);
}
.sp-chip {
  padding: var(--spacing-xs) 13px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--neu-25);
  background: var(--sur);
  color: var(--neu);
  cursor: pointer;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
  white-space: nowrap;
  line-height: var(--lh-none);
}
.sp-chip:hover:not(.is-active) {
  background: var(--fill-hover);
  color: var(--neu);
  border-color: var(--pri-25);
}
.sp-chip.is-active {
  background: var(--pri-25);
  color: var(--pri);
  border-color: transparent;
}
.sp-chip-add {
  padding: 2px 11px;
  color: var(--neu);
}
.sp-chip-add:hover {
  background: var(--fill-hover) !important;
  color: var(--neu) !important;
  border-color: var(--pri-25) !important;
}

.sp-extremes {
  display: flex;
  justify-content: space-between;
  padding: 0 2px;
}
.sp-extreme {
  color: var(--neu);
}

.sp-group {
  /* inline-flex so the control hugs its content (segments are content-width,
     never stretched to equal columns) instead of filling the row. Height off
     the shared --ctl-s token — matches .btn-sm next to it everywhere
     this sits alongside real buttons (e.g. the Live/Staging switch next to
     "Kundenansicht"). The active segment is an INSET pill (padding on the
     track, gap between segments) rather than a flush edge-to-edge fill —
     this is the one look every switcher in the app now shares, lifted
     verbatim from the former clients/index.vue view-switch. */
  position: relative;
  display: inline-flex;
  align-items: center;
  height: var(--ctl-s);
  box-sizing: border-box;
  padding: 3px;
  gap: var(--space-xxxs);
  max-width: 100%;
  /* --neu-50, not --neu-25 — the same (stronger) token .btn-ghost
     uses, so a switcher sitting next to a ghost button (Live/Staging next
     to Kundenansicht) doesn't read as a fainter, different-weight border. */
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-m);
  /* overflow-x:auto (not hidden) — segments never shrink (flex:0 0 auto
     below), so in a space-constrained container (e.g. a narrow dashboard
     widget tile) `hidden` would silently clip a label mid-letter with no
     way to reach it. Scrollable instead of clipped. */
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  background: var(--sur);
}

.sp-btn {
  /* Hug content: each segment is exactly as wide as its label needs, so long
     labels ("Diese Woche") are never clipped. Own intrinsic height (not
     stretched) — centered in the track by the group's align-items, which is
     what gives it the inset/floating look instead of touching top/bottom.
     position+z-index lifts the label above the floating .sp-pill layers
     (position:absolute siblings would otherwise paint over in-flow content
     regardless of DOM order). */
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: var(--space-xxs);
  flex: 0 0 auto;
  padding: var(--spacing-xs) var(--space-s);
  border-radius: var(--radius-s);
  color: var(--neu);
  background: transparent;
  border: none;
  cursor: pointer;
  transition: color 0.12s;
  white-space: nowrap;
  line-height: var(--lh-none);
}
.sp-btn:hover:not(.is-active):not(:disabled) { color: var(--neu); }
.sp-btn.is-active { color: var(--pri); }
.sp-btn:disabled { opacity: 0.4; cursor: not-allowed; }
/* Icon-only segment (no label — e.g. a List/Kanban view switch): fixed
   square instead of text-shaped padding, label comes from `title` (native
   tooltip) since there's no visible text. */
.sp-btn.icon-only { width: 26px; height: 26px; padding: 0; justify-content: center; }
/* Bild/Logo im Segment: Zeilenhöhe, Seitenverhältnis bleibt */
.sp-img { display: block; height: 16px; width: auto; max-width: 28px; object-fit: contain; flex-shrink: 0; }
.sp-btn.icon-only .sp-img { height: 18px; max-width: 20px; }
.sp-chip { display: inline-flex; align-items: center; gap: var(--space-xxs); }
.sp-chip:disabled { opacity: 0.4; cursor: not-allowed; }
/* multiple mode: no single sliding indicator makes sense with N actives, so
   each active segment keeps its own flat fill like before. */
.sp-group.is-multiple .sp-btn.is-active { background: var(--pri-25); }

/* The two floating layers behind the segment labels — see the template
   comment above .sp-group for why these exist instead of a per-button fill.
   translateX+width (not `left`) for the move so it's a compositor-friendly
   transform, not a layout-triggering property. */
.sp-pill {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 0;
  border-radius: var(--radius-s);
  pointer-events: none;
  transition: transform 220ms var(--ease), width 220ms var(--ease), opacity 160ms ease;
}
.sp-active-pill { z-index: 1; background: var(--pri-25); }
.sp-hover-pill { z-index: 0; background: var(--pri-25); }
/* Optional count badge behind the label (Option.count). */
.sp-count {
  display: inline-block;
  box-sizing: border-box;
  min-width: 18px;
  padding: 2px var(--spacing-xs);
  border-radius: var(--radius-pill);
  font-variant-numeric: tabular-nums;
  line-height: var(--lh-none);
  text-align: center;
  background: var(--fill-muted);
  color: var(--neu);
}
.sp-chip .sp-count { margin-left: var(--spacing-xs); }
.sp-btn.is-active .sp-count,
.sp-chip.is-active .sp-count {
  background: color-mix(in srgb, currentColor 25%, transparent);
  color: inherit;
}
.sp-add-btn {
  flex: 0 0 36px;
  color: var(--neu);
}
.sp-add-btn:hover {
  background: var(--fill-hover) !important;
  color: var(--neu) !important;
}

.sp-add-row {
  display: flex;
  gap: var(--spacing-xs);
  align-items: center;
  margin-top: 2px;
}
.sp-add-input {
  flex: 1;
  padding: 7px 10px;
  border: 1px solid var(--pri);
  border-radius: var(--radius-s);
  background: var(--sur);
  color: var(--neu);
  outline: none;
}
.sp-add-input:focus { box-shadow: none; }
.sp-add-ok {
  padding: var(--spacing-xs) var(--space-s);
  border-radius: var(--radius-s);
  border: none;
  background: var(--pri);
  color: var(--sur);
  cursor: pointer;
}
.sp-add-cancel {
  padding: var(--spacing-xs) 10px;
  border-radius: var(--radius-s);
  border: 1px solid var(--neu-25);
  background: transparent;
  color: var(--neu);
  cursor: pointer;
}
</style>
