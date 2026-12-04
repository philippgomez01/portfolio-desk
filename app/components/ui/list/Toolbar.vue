<!-- @kit gruppe="Navigation / Navbar/Leisten" zweck="Listenkopf über einer UiListTable: Ansichten-Reiter, Suche, Darstellungs-Umschalter, Spalten-Knopf, mobil Filter." statt="App-Kopfleiste → UiTopBar; Filter-Chips ohne Liste → UiFilterBar" beispiel="<UiListToolbar placeholder='Suchen' :views='views' columns @columns='openColumns' />" -->
<template>
  <div class="ui-list-toolbar">
    <div class="ltb-top">
      <div v-if="views" class="ltb-tabs"><ViewsMenu :views="views" :labels="labels" /></div>
      <div ref="barEl" class="ltb-bar">
        <div v-if="hasPanel" class="ltb-panel hide-desktop" :class="{ 'is-open': open }" :inert="!open">
          <div class="ltb-panel-in">
            <div class="ltb-panel-head">
              <strong :class="uiText('emphasis')">{{ L.filters }}</strong>
              <UiButton variant="ghost" @click="close">{{ L.done }}</UiButton>
            </div>
            <div class="ltb-mobile">
              <UiSegmentedPicker v-if="showModes" v-model="mode" class="ltb-mmodes" :options="modeOptions" :aria-label="L.modeLabel" />
              <slot name="mobile" :close="close" />
            </div>
          </div>
        </div>
        <UiFilterBar v-model:search="search" :placeholder="placeholder">
          <template #actions>
            <slot name="actions" />
            <UiButton v-if="hasPanel" class="hide-desktop tb-btn" :class="{ 'tb-sq': !filterCount }" :variant="open || filterCount > 0 ? 'primary' : 'ghost'" icon="filter"
              :title="L.filters" :aria-label="L.filters" :aria-expanded="open" @click="open = !open"><template v-if="filterCount > 0">{{ filterCount }}</template></UiButton>
            <UiButton v-if="selectable" class="hide-desktop tb-btn tb-sq" :variant="selectMode ? 'primary' : 'ghost'" icon="check-square"
              :title="L.selectMode" :aria-label="L.selectMode" :aria-pressed="selectMode" @click="selectMode = !selectMode" />
            <UiSegmentedPicker v-if="showModes" v-model="mode" class="hide-mobile ltb-modes" :options="modeOptions" :aria-label="L.modeLabel" :title="L.modeLabel" />
            <slot name="display" />
            <UiButton v-if="columns" class="hide-mobile tb-btn tb-sq" variant="ghost" icon="columns" :title="L.columns" :aria-label="L.columns" @click="emit('columns')" />
          </template>
        </UiFilterBar>
      </div>
    </div>
    <div v-if="slots.default || slots.right" class="ltb-views">
      <div class="ltb-left"><slot /></div>
      <div v-if="slots.right" class="ltb-right"><slot name="right" /></div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Generischer Listen-Kopf über einer UiListTable (Tickets, Handwerker, Portfolio). EINE Zeile auf Desktop:
//   links die Ansichten (Prop `views` → ViewsMenu.vue: Pill-Reiter im UiTabs-Stil + «+ Ansicht»),
//   rechts nur Werkzeuge: kompakte Suche (~260px, wächst beim Fokus auf ~380px; Taste `/` fokussiert sie, ausser man tippt schon in einem Feld),
//   Slot `#actions`, Darstellungs-Umschalter (Prop `modes` + v-model:mode, Icon-Segmente, nur bei ≥2 Einträgen) und Icon-Knopf «Spalten»
//   (Prop `columns` → emit `columns`). Den Knopf/Popover «Anzeige» gibt es nicht mehr; ein noch gefüllter Slot `#display` (veraltet) wird inline
//   rechts neben dem Umschalter gerendert. Darunter (nur wenn befüllt) die zweite Zeile: `#default` links, `#right` rechts.
// Ansichten: Presets + gespeicherte Ansichten, «Mehr ▾» nur bei Platzmangel / für `overflow`-Presets. Änderungen («Geändert · Speichern · Als neue Ansicht ·
// Verwerfen») liefert UiListViewChanges (z.B. in `#chips-end` der Tabelle). Ohne `views` unverändert.
// Mobil (≤720px): die Such-/Filterleiste ist Teil des Listenkopfs (sticky unter der TopBar, EINE Zeile): Suchfeld + Filter-Knopf
// (mit Slot `mobile` ODER `modes`). Das Filter-Megamenu klappt per Filter-Knopf unter der Suche auf: zuoberst der Darstellungs-Umschalter (`modes`), darunter
// Slot `mobile` (vertikal gestapelt, volle Breite; Slot-Prop `close`). Werteänderungen schliessen es nicht; zu per Fertig, Filter-Knopf, Escape,
// Klick ausserhalb. Prop `filterCount` = Badge. Die Ansichten liegen mobil im normalen Fluss über der Liste (horizontal scrollbar), ihr «⋯»-Menü
// öffnet als Bottom-Sheet.
// Bulk-Auswahl (zu UiListTable `selectable`): Prop `selectable` + v-model:select-mode → mobil Knopf «Auswählen» neben dem Filter-Knopf.
import { computed, onBeforeUnmount, onMounted, ref, useSlots } from 'vue'
import type { UiListViews } from '../../../composables/useUiListViews'
import type { UiListLabels } from '../../../utils/uiListTypes'
import { UI_LIST_LABELS } from '../../../utils/uiListTypes'
import UiButton from '../Button.vue'
import UiFilterBar from '../FilterBar.vue'
import UiSegmentedPicker from '../input/SegmentedPicker.vue'
import ViewsMenu from './ViewsMenu.vue'
import { useUiFloatingLayer } from '../../../composables/useUiFloatingLayer'
import { uiText } from '../../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  placeholder?: string
  /** Icon-Knopf «Spalten» rechts (emit `columns`). */
  columns?: boolean
  /** Texte überschreiben (Partial von UiListLabels). */
  labels?: Partial<UiListLabels>
  /** Anzahl aktiver Filter im mobilen Menü (Badge am Filter-Knopf). */
  filterCount?: number
  /** Mobil Knopf «Auswählen» (toggelt v-model:select-mode der Tabelle). */
  selectable?: boolean
  /** Ansichten (Rückgabe von useUiListViews). */
  views?: UiListViews
  /** Darstellungen (z.B. Liste/Board) als Icon-Umschalter rechts; v-model:mode. Gerendert nur bei ≥2 Einträgen. */
  modes?: { value: string; icon: string; label: string }[]
}>(), { placeholder: '', columns: false, labels: undefined, filterCount: 0, selectable: false, views: undefined, modes: undefined })
const search = defineModel<string>('search', { default: '' })
const selectMode = defineModel<boolean>('selectMode', { default: false })
const mode = defineModel<string>('mode', { default: '' })
const emit = defineEmits<{ columns: [] }>()
const slots = useSlots()
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const showModes = computed(() => (props.modes?.length ?? 0) >= 2)
const modeOptions = computed(() => (props.modes ?? []).map((m) => ({ value: m.value, icon: m.icon, title: m.label, label: '' })))
const hasPanel = computed(() => !!slots.mobile || showModes.value)

// Mobiles Filter-Megamenu
const open = ref(false)
const barEl = ref<HTMLElement | null>(null)
const close = () => { open.value = false }
const isLayer = (t: HTMLElement) => !!t.closest?.('[role="listbox"],[role="option"],[role="dialog"],[role="menu"],[data-ui-layer]') // Dropdowns der Controls (teleportiert)
// Ebenen-Stapel (ESC schliesst das Megamenu) + Klick daneben (pointerdown, Capture); Leiste und teleportierte
// Dropdowns der Controls zählen nicht als daneben.
useUiFloatingLayer({
  open: () => open.value,
  onClose: close,
  outside: { event: 'pointerdown', inside: () => [barEl.value], ignore: (t) => isLayer(t as HTMLElement) },
})
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') return
  // `/` fokussiert die Suche (Desktop), ausser man tippt schon in einem Feld.
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
  const t = e.target as HTMLElement | null
  if (t && (/^(input|textarea|select)$/i.test(t.tagName) || t.isContentEditable)) return
  if (!window.matchMedia?.('(min-width: 721px)').matches) return
  const inp = barEl.value?.querySelector<HTMLInputElement>('.filter-search-input')
  if (!inp || !inp.offsetParent) return
  e.preventDefault()
  inp.focus()
  inp.select()
}

onMounted(() => { document.addEventListener('keydown', onKey) })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKey) })
</script>

<style scoped>
/* Mobiler Bulk-Modus der Tabelle: Such-/Filterleiste weicht der Bulk-Leiste (html-Klasse von UiListTable). */
:global(html.ui-list-bulk-active .ltb-bar) { display: none; }
/* Suche, Knöpfe, Ansichten und Flags: eine Höhe, ein Radius, eine Schriftgrösse. */
.ui-list-toolbar { --ctl-s: 38px; --control-h-sm: 38px; } /* alter Name mit: Tool-Inhalt in den Slots */
.ltb-top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-m); margin-bottom: var(--space-xs); }
.ltb-tabs { flex: 1 1 0; min-width: 0; }
.ltb-bar { flex: none; margin-left: auto; }
/* Desktop: kompaktes Suchfeld, wächst beim Fokus. */
@media (min-width: 721px) {
  .ltb-bar :deep(.filter-search) { flex: none; width: 260px; min-width: 0; transition: width .18s ease; }
  .ltb-bar :deep(.filter-search:focus-within) { width: min(380px, 40vw); }
  .ltb-bar :deep(.ui-filter-bar) { flex-wrap: nowrap; }
  @media (prefers-reduced-motion: reduce) { .ltb-bar :deep(.filter-search) { transition: none; } }
}
.ltb-bar :deep(.filter-search-input) { height: var(--ctl-s); padding-block: 0; border-radius: var(--radius-m); }
.ltb-bar :deep(.filter-actions) { gap: var(--spacing-xs); }
@media (min-width: 721px) { .ltb-bar :deep(.filter-actions:not(:has(> :not(.hide-desktop)))) { display: none; } .ltb-bar :deep(.filter-actions) { align-items: center; } } /* nur .hide-desktop-Knöpfe → leerer Container verursacht sonst gap rechts */
/* Icon-Knöpfe (Spalten, Filter, Flags): quadratisch auf Suchfeld-Höhe, Zahl daneben wenn aktiv. */
.ui-list-toolbar :deep(.tb-btn) { min-height: var(--ctl-s); height: var(--ctl-s); min-width: var(--ctl-s); padding: 0 var(--space-s); gap: var(--spacing-xs);
  font-size: var(--p-s); font-variant-numeric: tabular-nums; }
.ui-list-toolbar :deep(.tb-sq) { padding: 0; }
.ltb-views { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-xs); margin-bottom: var(--space-m); }
.ltb-modes :deep(.sp-group) { height: var(--ctl-s); }
.ltb-mmodes { width: 100%; }
.ltb-left, .ltb-right { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-xs); }
.ltb-left:empty { display: none; }
@media (max-width: 720px) { .ltb-views:not(:has(.ltb-left > :not(.hide-mobile))):not(:has(.ltb-right)) { display: none; } }
.ltb-right { margin-left: auto; }
/* Mobil: Such-/Filterleiste = Teil des Listenkopfs, sticky unter der TopBar (iOS-«Search bar»), statt schwebend unten.
   `display: contents` hebt .ui-list-toolbar/.ltb-top auf, damit die Leiste gegen die Seite (nicht nur den Kopf) klebt. */
@media (max-width: 720px) {
  .ui-list-toolbar { --ctl-s: 44px; --control-h-sm: 44px; display: contents; }
  .ltb-top { display: contents; }
  .ltb-tabs { margin-bottom: var(--space-xs); }
  .ltb-bar { position: sticky; z-index: 40; top: var(--topbar-h, 0px); display: flex; flex-direction: column-reverse;
    margin: 0 0 var(--space-xs); padding: var(--spacing-xs) 0; background: var(--bg-base); }
  .ltb-views { margin-bottom: var(--space-xs); }
  .ltb-panel { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows .2s ease, opacity .2s ease; }
  .ltb-panel.is-open { grid-template-rows: 1fr; opacity: 1; margin-top: var(--space-xs); padding: var(--space-xs); background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m); }
  .ltb-panel-in { min-height: 0; overflow: hidden; display: flex; flex-direction: column;
    max-height: min(60vh, calc(100dvh - var(--topbar-h, 0px) - var(--bottomnav-h, 0px) - 140px)); }
  .ltb-panel.is-open .ltb-panel-in { overflow-y: auto; }
  .ltb-panel-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs); flex-shrink: 0;
    padding-bottom: var(--spacing-xs); }
  .ltb-mobile { display: flex; flex-direction: column; gap: var(--space-xs); padding-top: 10px; } /* 10px: angehobenes Floating-Label nicht abschneiden */
  .ltb-mobile > * { width: 100%; }
  .ltb-mobile :deep(.wrap) { height: var(--ctl-s); }
  .ltb-mobile :deep(.field) { min-width: 0; width: 100%; max-width: none; margin: 0; }
  .ltb-mobile :deep(.sp-wrap), .ltb-mobile :deep(.sp-group) { width: 100%; box-sizing: border-box; }
  .ltb-mobile :deep(.sp-group) { display: flex; }
  .ltb-mobile :deep(.sp-btn) { flex: 1 1 0; justify-content: center; }
  @media (prefers-reduced-motion: reduce) { .ltb-panel { transition: none; } }
  .ltb-bar :deep(.ui-filter-bar) { flex-wrap: nowrap; }
  .ltb-bar :deep(.filter-search) { min-width: 0; }
  .ltb-bar :deep(.filter-search-input) { font-size: var(--p-xl); } /* iOS zoomt sonst beim Fokus */
  .ltb-bar :deep(.filter-actions) { flex-shrink: 0; }
  .ltb-bar :deep(.filter-controls) { display: none; }
}
/* Text-Reset (base.css): strong/b/Überschriften sind ohne eigene Regel nicht mehr fett. */
</style>
