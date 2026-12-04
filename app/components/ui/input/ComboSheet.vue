<!-- @kit gruppe="Inputs / Picker Sonstige" zweck="Auswahlliste mit Suche als Bottom-Sheet für Touch und schmale Screens (nutzt UiInput combobox/select)." statt="Beliebiger Inhalt im Dialog → LayoutModal; Seitenpanel → LayoutDrawer; Schnellansicht einer Listenzeile → UiListQuickSheet" beispiel="<UiInputComboSheet :open='open' :rows='rows' :selected='selected' @pick='pick' @close='open = false' />" -->
<template>
  <Teleport :to="floatingTarget">
    <Transition name="csheet">
      <div
        v-if="open"
        class="ui-input-combo-sheet csheet-root"
        :style="rootStyle"
        @keydown.esc.stop.prevent="emit('close')"
      >
        <div class="csheet-scrim" @click="emit('close')" />
        <div
          class="csheet"
          :class="{ 'is-kb': keyboard }"
          role="dialog"
          aria-modal="true"
          :aria-label="title || undefined"
        >
          <div class="csheet-grip" aria-hidden="true" />
          <div class="csheet-head">
            <span class="csheet-title" :class="uiText('title-dialog')">{{ title }}</span>
            <button type="button" class="csheet-x" aria-label="Schliessen" @click="emit('close')">
              <UiIcon name="x" :size="18" />
            </button>
          </div>
          <div class="csheet-search">
            <input
              ref="searchRef"
              type="search"
              class="csheet-input" :class="uiText('lead')"
              :value="query"
              :placeholder="searchPlaceholder"
              autocomplete="off"
              autocapitalize="off"
              autocorrect="off"
              spellcheck="false"
              enterkeyhint="done"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded="true"
              :aria-controls="listId"
              :aria-activedescendant="activeIdx >= 0 ? `${listId}-${activeIdx}` : undefined"
              @input="query = ($event.target as HTMLInputElement).value"
              @keydown.down.prevent="move(1)"
              @keydown.up.prevent="move(-1)"
              @keydown.enter.prevent="commitActive"
            />
          </div>
          <ul :id="listId" ref="listRef" class="csheet-list" role="listbox" :aria-multiselectable="multi || undefined">
            <template v-for="(opt, i) in rows" :key="opt.value">
              <li v-if="opt.group && (i === 0 || rows[i - 1]?.group !== opt.group)" class="csheet-group" :class="uiText('hint-strong')" role="presentation">{{ opt.group }}</li>
              <li
                :id="`${listId}-${i}`"
                class="csheet-opt"
                :class="{ 'is-selected': isSel(opt.value), 'is-active': i === activeIdx, 'has-image': !!opt.image, 'is-disabled': !!opt.disabled }"
                role="option"
                :aria-selected="isSel(opt.value)"
                :aria-disabled="opt.disabled || undefined"
                :title="opt.title"
                @click="!opt.disabled && emit('pick', opt.value)"
              >
                <img v-if="opt.image" :src="opt.image" alt="" loading="lazy" class="csheet-thumb" />
                <UiIcon v-else-if="opt.icon" :name="opt.icon" :size="18" class="csheet-icon" />
                <span v-if="opt.images?.length" class="csheet-logos" :class="uiText('lead')" aria-hidden="true"><img v-for="(src, k) in opt.images" :key="k" :src="src" alt="" loading="lazy" class="csheet-logo" /></span>
                <span v-if="opt.code" class="csheet-code" :class="uiText('meta')">{{ opt.code }}</span>
                <span v-if="$slots.option" class="csheet-slot" :class="uiText('lead')">
                  <slot name="option" :option="opt" :active="i === activeIdx" :selected="isSel(opt.value)" />
                </span>
                <span v-else class="csheet-text">
                  <span class="csheet-label" :class="uiText('lead')">{{ opt.label }}</span>
                  <span v-if="opt.meta" class="csheet-meta" :class="uiText('body')">{{ opt.meta }}</span>
                </span>
                <UiIcon v-if="isSel(opt.value)" name="check" :size="18" class="csheet-check" />
              </li>
            </template>
            <li v-if="loading" class="csheet-empty" :class="uiText('large')" role="presentation">Suche…</li>
            <li v-else-if="!rows.length && !createText && !hintText" class="csheet-empty" :class="uiText('large')" role="presentation">Keine Treffer.</li>
          </ul>
          <div v-if="createText || hintText || multi" class="csheet-foot">
            <button
              v-if="createText"
              type="button"
              class="csheet-opt csheet-create"
              :class="{ 'is-active': activeIdx === rows.length }"
              @click="emit('create')"
            >
              <UiIcon name="plus" :size="18" />
              <span class="csheet-text"><span class="csheet-label" :class="uiText('lead')">{{ createText }}</span></span>
            </button>
            <button
              v-else-if="hintText"
              type="button"
              class="csheet-opt csheet-create"
              :class="hintAction ? 'is-action' : 'is-hint'"
              @click="hintAction ? emit('hint') : focusSearch()"
            >
              <UiIcon name="plus" :size="18" />
              <span class="csheet-text"><span class="csheet-label" :class="uiText('lead')">{{ hintText }}</span></span>
            </button>
            <button v-if="multi" type="button" class="csheet-done" :class="uiText('lead-strong')" @click="emit('close')">{{ doneLabel }}</button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// Bottom-Sheet für Auswahllisten auf Touch/schmal (≤720px). Reine Darstellung: Filterung, Wert-Logik
// und create-Kandidat bleiben im Elternteil (ui/input/Input.vue) — hier nur Zeilen rein, Events raus.
// Sheet liegt im Visual Viewport (iOS-Tastatur): Höhe/Top folgen `visualViewport`.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { CSSProperties } from 'vue'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { useUiFloatingLayer } from '../../../composables/useUiFloatingLayer'
import { uiText } from '../../../utils/uiTextRoles'
const floatingTarget = useFloatingTarget()

export interface ComboSheetRow {
  value: string | number
  label: string
  meta?: string
  code?: string
  image?: string
  /** mehrere kleine Logos vor dem Label (z.B. Handelspaar) */
  images?: string[]
  icon?: string
  group?: string
  /** nicht wählbar (gedämpft, Tastatur überspringt) */
  disabled?: boolean
  /** Tooltip (nativ) */
  title?: string
}

const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  rows: ComboSheetRow[]
  /** Gewählte Werte (Häkchen). */
  selected?: (string | number)[]
  multi?: boolean
  searchPlaceholder?: string
  /** Suchfeld bekommt Fokus (= Tastatur). Aus bei kurzen Listen. */
  autofocusSearch?: boolean
  loading?: boolean
  /** Feste Zeile unten: «„q" übernehmen». */
  createText?: string
  /** Feste Zeile unten: Hinweis (nicht wählbar, ausser `hintAction`). */
  hintText?: string
  hintAction?: boolean
  /** Autocomplete-Freitext: Enter ohne Pfeil-Auswahl schliesst (übernimmt den Text) statt die erste Zeile zu wählen. */
  freeText?: boolean
  doneLabel?: string
}>(), {
  selected: () => [],
  searchPlaceholder: 'Suchen…',
  doneLabel: 'Fertig',
})

const emit = defineEmits<{
  pick: [value: string | number]
  create: []
  hint: []
  close: []
}>()
const query = defineModel<string>('query', { default: '' })

const searchRef = ref<HTMLInputElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
const listId = `csheet-${Math.random().toString(36).slice(2, 8)}`
const activeIdx = ref(-1)
const keyboard = ref(false)
const vp = ref<{ top: number; height: number } | null>(null)

const selSet = computed(() => new Set(props.selected.map(String)))
const isSel = (v: string | number) => selSet.value.has(String(v))
const rowCount = computed(() => props.rows.length + (props.createText ? 1 : 0))

watch(() => props.rows, () => { activeIdx.value = -1 })

const enabledAt = (i: number) => i >= props.rows.length || !props.rows[i]?.disabled
function move(d: number) {
  const n = rowCount.value
  if (!n) return
  let to = activeIdx.value
  for (let k = 0; k < n; k++) {
    to = (to + d + n) % n
    if (enabledAt(to)) break
  }
  if (!enabledAt(to)) return
  activeIdx.value = to
  nextTick(() => listRef.value?.querySelector<HTMLElement>('.csheet-opt.is-active')?.scrollIntoView({ block: 'nearest' }))
}
function commitActive() {
  if (props.freeText && activeIdx.value < 0) return emit('close')
  let i = activeIdx.value >= 0 ? activeIdx.value : 0
  if (activeIdx.value < 0) while (i < props.rows.length && props.rows[i]?.disabled) i++
  if (i < props.rows.length) { const r = props.rows[i]; if (r && !r.disabled) emit('pick', r.value) }
  else if (props.createText) emit('create')
}
function focusSearch() { searchRef.value?.focus({ preventScroll: true }) }

const rootStyle = computed<CSSProperties>(() =>
  vp.value ? { top: `${vp.value.top}px`, height: `${vp.value.height}px` } : {},
)
function syncViewport() {
  const vv = window.visualViewport
  if (!vv) return
  vp.value = { top: vv.offsetTop, height: vv.height }
  keyboard.value = window.innerHeight - vv.height > 120
}

let prevOverflow = ''
function onOpen() {
  prevOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  syncViewport()
  window.visualViewport?.addEventListener('resize', syncViewport)
  window.visualViewport?.addEventListener('scroll', syncViewport)
  nextTick(() => { if (props.autofocusSearch) focusSearch() })
}
function onClose() {
  document.body.style.overflow = prevOverflow
  window.visualViewport?.removeEventListener('resize', syncViewport)
  window.visualViewport?.removeEventListener('scroll', syncViewport)
  vp.value = null
  keyboard.value = false
  activeIdx.value = -1
}
watch(() => props.open, (o) => { if (typeof document === 'undefined') return; o ? onOpen() : onClose() }, { immediate: true, flush: 'post' })
// Overlay-Stapel (leichte Ebene): ESC im Sheet schliesst wie bisher lokal (stopPropagation); liegt der Fokus ausserhalb
// (z. B. auf dem readonly-Feld bei kurzen Listen), schliesst der Stapel das Sheet statt des Dialogs darunter.
useUiFloatingLayer({ open: () => props.open, onClose: () => { if (props.open) emit('close') } })
onBeforeUnmount(() => { if (props.open) onClose() })
</script>

<style scoped>
.csheet-root {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  z-index: var(--z-popover, 2200);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  overscroll-behavior: contain;
}
.csheet-scrim { position: absolute; inset: 0; background: var(--media-scrim); }
.csheet {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 85%;
  background: var(--sur);
  color: var(--neu);
  border-radius: var(--radius-l, 16px) var(--radius-l, 16px) 0 0;
  box-shadow: var(--shadow-l);
  padding-bottom: var(--safe-bottom);
}
.csheet.is-kb { padding-bottom: 0; }
.csheet-grip {
  width: 36px; height: 4px; border-radius: 2px;
  background: var(--neu-50); margin: var(--space-xs) auto 0; flex-shrink: 0; /* neu-line */
}
.csheet-head {
  display: flex; align-items: center; gap: var(--space-xs);
  padding: var(--spacing-xs) var(--space-xs) var(--spacing-xs) var(--space-m); flex-shrink: 0;
}
.csheet-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.csheet-x {
  width: 44px; height: 44px; display: grid; place-items: center;
  background: none; border: 0; border-radius: 50%; color: var(--neu); cursor: pointer;
}
.csheet-x:active { background: var(--fill-hover); }
.csheet-search { padding: 0 var(--space-s) var(--space-xs); flex-shrink: 0; }
.csheet-input {
  width: 100%; box-sizing: border-box; height: 44px; padding: 0 14px;
  font-family: inherit; /* ≥16px: kein iOS-Zoom */
  color: var(--neu); background: var(--bg-base);
  border: 1px solid var(--neu-50); border-radius: var(--radius-m);
  outline: none; -webkit-appearance: none; appearance: none;
}
.csheet-input:focus { border-color: var(--pri); }
.csheet-list {
  list-style: none; margin: 0; padding: 0 var(--space-xs) var(--space-xs); flex: 1 1 auto; min-height: 0;
  overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;
}
.csheet-group {
  padding: 10px 10px var(--space-xxs);
  text-transform: uppercase; letter-spacing: var(--tracking-wider); color: var(--neu);
}
.csheet-opt {
  display: flex; align-items: center; gap: var(--space-s); width: 100%; box-sizing: border-box;
  min-height: 48px; padding: var(--space-xs) var(--space-s); border-radius: var(--radius-m);
  font-family: inherit; color: var(--neu); text-align: left;
  background: none; border: 0; cursor: pointer; -webkit-tap-highlight-color: transparent;
}
.csheet-opt:active, .csheet-opt.is-active { background: var(--fill-hover); }
.csheet-opt.is-selected { color: var(--pri); }
.csheet-opt.has-image { align-items: flex-start; }
.csheet-opt.is-disabled, .csheet-opt.is-disabled:active { opacity: 0.45; background: transparent; }
.csheet-logos { display: inline-flex; align-items: center; flex-shrink: 0; }
.csheet-logo { width: 24px; height: 24px; border-radius: 50%; object-fit: cover; background: var(--sur); box-shadow: 0 0 0 2px var(--sur); }
.csheet-logo + .csheet-logo { margin-left: -8px; }
.csheet-thumb { width: 96px; height: 54px; object-fit: cover; border-radius: 4px; flex-shrink: 0; background: var(--bg-base); }
.csheet-icon { flex-shrink: 0; color: var(--neu); }
.csheet-code { font-family: var(--font-code); color: var(--neu); text-transform: uppercase; flex-shrink: 0; }
.csheet-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.csheet-slot { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-xs); }
.csheet-label { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.csheet-opt.has-image .csheet-label { white-space: normal; word-break: break-word; }
.csheet-meta { color: var(--neu); }
.csheet-check { flex-shrink: 0; color: var(--pri); }
.csheet-empty { padding: var(--space-m) var(--space-s); color: var(--neu); }
.csheet-foot {
  flex-shrink: 0; padding: var(--space-xs) var(--space-s) var(--space-s); border-top: 1px solid var(--neu-25);
  display: flex; flex-direction: column; gap: var(--space-xs);
}
.csheet-create { color: var(--pri); }
.csheet-create.is-hint { color: var(--neu); font-style: italic; }
.csheet-done {
  height: 48px; border: 0; border-radius: var(--radius-m); cursor: pointer;
  font-family: inherit;
  background: var(--pri); color: var(--sur);
}

.csheet-enter-active, .csheet-leave-active { transition: opacity 200ms ease; }
.csheet-enter-active .csheet, .csheet-leave-active .csheet { transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.csheet-enter-from, .csheet-leave-to { opacity: 0; }
.csheet-enter-from .csheet, .csheet-leave-to .csheet { transform: translateY(100%); }
@media (prefers-reduced-motion: reduce) {
  .csheet-enter-active, .csheet-leave-active, .csheet-enter-active .csheet, .csheet-leave-active .csheet { transition: none; }
  .csheet-enter-from .csheet, .csheet-leave-to .csheet { transform: none; }
}
</style>
