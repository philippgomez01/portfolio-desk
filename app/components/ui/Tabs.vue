<!-- @kit gruppe="Navigation / Tabs" zweck="Reiter-Leiste zum Wechsel zwischen Ansichten einer Seite (v-model); Inhalt in LayoutTabPanel." statt="Wahl ändert nur Felder/Filter/Anzeige im Formular → UiInputSegmentedPicker rail; Icon-Reiter → UiIconTabs; Navigation zwischen Seiten → UiSidebar" beispiel="<UiTabs v-model='tab' :tabs='[{ id: `info`, label: `Info` }, { id: `verlauf`, label: `Verlauf` }]' />" -->
<template>
  <nav ref="listRef" class="ui-tabs tabs" :class="{ 'edge-l': edge.l, 'edge-r': edge.r }" role="tablist">
    <button
      v-for="t in tabs" :key="t.id"
      type="button"
      role="tab"
      :aria-selected="modelValue === t.id"
      :class="['tab', 'ui-pilltab', { active: modelValue === t.id, 'is-active': modelValue === t.id }, modelValue === t.id ? uiText('nav-active') : uiText('nav')]"
      @click="emit('update:modelValue', t.id)"
    >
      <UiIcon v-if="t.icon" :name="t.icon" :size="14" />
      <span class="ui-pilltab-label" :data-label="t.label">{{ t.label }}</span>
      <span v-if="t.count !== undefined && t.count !== null" class="tab-count ui-pilltab-count" :class="uiText('meta')">{{ t.count }}</span>
      <UiStatusDot v-if="t.dot" class="alert-dot" tone="error" :size="6" />
      <span
        v-if="isDetachable(t)"
        class="tab-detach"
        role="button"
        tabindex="0"
        title="Als Fenster öffnen"
        aria-label="Als Fenster öffnen"
        @click.stop="emit('detach', t.id)"
        @keydown.enter.stop.prevent="emit('detach', t.id)"
        @keydown.space.stop.prevent="emit('detach', t.id)"
      >
        <UiIcon name="maximize" :size="12" />
      </span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import UiStatusDot from './StatusDot.vue'
import { uiText } from '../../utils/uiTextRoles'

export interface UiTab {
  id: string
  label: string
  icon?: string
  dot?: boolean
  /** Anzahl-Badge hinter dem Label (null/undefined = kein Badge) */
  count?: number | null
  /** Überschreibt die Prop `detachable` für diesen Tab (z.B. false ohne eigenständige Ansicht) */
  detachable?: boolean
}

// kit-standard: kontrolliert — Klick auf den aktiven Tab meldet `update:modelValue` erneut (Tools scrollen/navigieren darauf), Anzeige ohne Listener bleibt beim Prop (Test) — defineModel änderte beides.
const props = defineProps<{
  tabs: UiTab[]
  modelValue: string
  /** Pro Tab ein kleiner «Als Fenster öffnen»-Knopf (Hover/Fokus), emittiert `detach` */
  detachable?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  detach: [id: string]
}>()

const isDetachable = (t: UiTab) => t.detachable ?? props.detachable ?? false

// E3 „Ansichten“ (docs/navigation-konzept.md): auf schmalen Screens scrollt
// die Leiste horizontal — der aktive Tab wird ins Bild geholt (auch beim
// ersten Rendern, z.B. Deep-Link auf den 6. Tab). Nur die Leiste scrollt,
// nie die Seite (kein scrollIntoView).
const listRef = ref<HTMLElement | null>(null)
function revealActive() {
  const list = listRef.value
  const el = list?.querySelector<HTMLElement>('.tab.active')
  if (!list || !el || list.scrollWidth <= list.clientWidth) return
  const left = el.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft
  if (left < list.scrollLeft || left + el.offsetWidth > list.scrollLeft + list.clientWidth) {
    list.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' })
  }
}
const edge = reactive({ l: false, r: false })
function measureEdges() {
  const el = listRef.value
  if (!el) return
  edge.l = el.scrollLeft > 2
  edge.r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}
onMounted(() => {
  revealActive()
  measureEdges()
  listRef.value?.addEventListener('scroll', measureEdges, { passive: true })
  window.addEventListener('resize', measureEdges)
})
onBeforeUnmount(() => window.removeEventListener('resize', measureEdges))
watch(() => props.modelValue, () => nextTick(() => { revealActive(); measureEdges() }))
watch(() => props.tabs.length, () => nextTick(measureEdges))
</script>

<style scoped>
.tabs {
  font-family: var(--font-nav);
  display: flex;
  gap: var(--tab-gap);
  padding: 2px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar { display: none; }
/* Weicher Rand, wo die Leiste weiterläuft. */
.tabs.edge-r { -webkit-mask-image: linear-gradient(to right, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to right, var(--neu) calc(100% - 28px), transparent); }
.tabs.edge-l { -webkit-mask-image: linear-gradient(to left, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to left, var(--neu) calc(100% - 28px), transparent); }
.tabs.edge-l.edge-r { -webkit-mask-image: linear-gradient(to right, transparent, var(--neu) 28px, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to right, transparent, var(--neu) 28px, var(--neu) calc(100% - 28px), transparent); }
@media (max-width: 720px), (pointer: coarse) { .tabs { padding-top: var(--space-xs); margin-top: -6px; } } /* Platz für die 44px-Trefferfläche der Pillen (::after in base.css) */

/* Reiter-Look (weiche Pillen, aktiv = Primär-Tönung, Count-Badge) liegt geteilt in theme/base.css (.ui-pilltab / .ui-pilltab-count) —
   dieselben Klassen nutzt die Ansichten-Zeile der Listen (UiListViewsMenu). Hier nur, was nur Tabs braucht. */
.tab { position: relative; }

.tab-detach {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-right: calc(var(--spacing-xs) * -1);
  padding: 2px;
  border-radius: var(--radius-s, 4px);
  opacity: 0;
  transition: opacity var(--transition), background-color var(--transition);
}
.tab:hover .tab-detach,
.tab:focus-visible .tab-detach,
.tab-detach:focus-visible { opacity: 0.7; }
.tab-detach:hover { opacity: 1; background: var(--fill-hover); }
@media (hover: none) { .tab-detach { opacity: 0.7; } }

.alert-dot { margin-left: var(--space-xxs); }
</style>
