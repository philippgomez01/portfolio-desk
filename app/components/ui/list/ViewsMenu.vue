<!-- @kit gruppe="Navigation / Menüs" zweck="Ansichten-Reiter einer Liste: Presets, gespeicherte Ansichten, «+ Ansicht», Umbenennen/Löschen per Menü." statt="Allgemeine Reiter → UiTabs; Umschalter ohne Speichern → UiInputSegmentedPicker rail (UiListToolbar bindet dies ein)" beispiel="<UiListViewsMenu :views='views' />" -->
<template>
  <div ref="root" class="ui-list-views-menu" :class="{ 'edge-l': edge.l, 'edge-r': edge.r }">
    <div ref="scroller" class="vt-scroll" role="tablist" :aria-label="L.view" @scroll.passive="measure" @keydown="onTabKey" @pointerover="onHover" @pointerleave="onHoverLeave">
      <span class="vt-hover" :class="{ 'on is-on': hov.on && !drag.on, jump: hov.jump }" :style="{ transform: `translateX(${hov.x}px)`, width: `${hov.w}px` }" aria-hidden="true" />
      <span class="vt-thumb" :class="{ 'on is-on': thumb.w > 0 }" :style="{ transform: `translateX(${thumb.x}px)`, width: `${thumb.w}px` }" aria-hidden="true" />
      <span v-for="t in shown" :key="t.id" class="vt-item" :data-tid="t.id"
        :class="{ 'on is-on': t.id === activeKey, 'has-menu': hasMenu(t), 'is-drag': drag.id === t.id && drag.on, 'drop-before': drag.on && drag.over === t.id, 'is-sortable': t.kind === 'view' && t.id !== '' }"
        @pointerdown="onItemDown($event, t)">
        <!-- ui-kit: ok — Ansichten-Reiter (Pill-Stil wie UiTabs) -->
        <button type="button" class="vt-main ui-pilltab" :class="[{ 'is-active': t.id === activeKey }, t.id === activeKey ? uiText('nav-active') : uiText('nav')]" role="tab" :aria-selected="t.id === activeKey"
          :tabindex="t.id === activeKey ? 0 : -1" @click="onTabClick(t)">
          <UiIcon v-if="t.icon" :name="t.icon" :size="14" />
          <span class="vt-name ui-pilltab-label" :data-label="tabName(t)">{{ tabName(t) }}</span>
          <span v-if="typeof t.count === 'number'" class="ui-pilltab-count" :class="uiText('meta')">{{ t.count }}</span>
        </button>
        <!-- ui-kit: ok — «⋯»-Menü einer gespeicherten Ansicht -->
        <button v-if="hasMenu(t)" type="button" class="vt-kebab" :title="L.viewTabMenu" :aria-label="`${L.viewTabMenu}: ${t.name}`" aria-haspopup="menu"
          :aria-expanded="menu.kind === 'tab' && menu.id === t.id" @click.stop="openMenu('tab', $event.currentTarget as HTMLElement, t.id)"><UiIcon name="dots" :size="15" /></button>
      </span>
      <!-- ui-kit: ok — «Mehr»-Menü der Ansichten-Zeile -->
      <button v-if="more.length" type="button" class="vt-more ui-pilltab" :class="uiText('nav')" aria-haspopup="menu" :aria-expanded="menu.kind === 'more'" @click="openMenu('more', $event.currentTarget as HTMLElement)">
        {{ L.viewMore }}<UiIcon name="chevron-down" :size="13" />
      </button>
      <span v-if="drag.on && drag.over === ''" class="vt-endmark" aria-hidden="true" />
      <!-- ui-kit: ok — «+» neue Ansicht, Teil des Switchers -->
      <button type="button" class="vt-add" :title="L.viewNewTab" :aria-label="L.viewNewTab" @click="newDlg = true"><UiIcon name="plus" :size="16" /></button>
    </div>

    <!-- Mess-Zeile (unsichtbar): Breiten aller Reiter, damit «Mehr» nur bei echtem Platzmangel erscheint. -->
    <div ref="measureEl" class="vt-measure" aria-hidden="true" inert>
      <span v-for="t in cand" :key="t.id" :data-mid="t.id" class="vt-item" :class="{ 'has-menu': hasMenu(t) }">
        <span class="vt-main ui-pilltab" :class="[{ 'is-active': t.id === activeKey }, t.id === activeKey ? uiText('nav-active') : uiText('nav')]">
          <UiIcon v-if="t.icon" :name="t.icon" :size="14" /><span class="vt-name ui-pilltab-label" :data-label="tabName(t)">{{ tabName(t) }}</span><span v-if="typeof t.count === 'number'" class="ui-pilltab-count" :class="uiText('meta')">{{ t.count }}</span>
        </span>
      </span>
      <span data-mmore class="vt-more ui-pilltab" :class="uiText('nav')">{{ L.viewMore }}<UiIcon name="chevron-down" :size="13" /></span>
    </div>

    <Teleport :to="floatingTarget">
      <div v-if="menu.kind" ref="menuEl" class="vt-menu" :class="uiText('small')" role="menu" data-ui-layer :aria-label="menu.kind === 'tab' ? L.viewTabMenu : L.viewMore" :style="{ left: `${menu.left}px`, top: `${menu.top}px` }">
        <template v-if="menu.kind === 'tab' && menuView">
          <!-- ui-kit: ok — Menüzeile des Ansicht-Menüs -->
          <button type="button" class="vt-mi" role="menuitem" @click="act(askRename)"><UiIcon name="pencil" :size="14" /><span>{{ L.viewRename }}</span></button>
          <!-- ui-kit: ok — Menüzeile des Ansicht-Menüs -->
          <button type="button" class="vt-mi" role="menuitemcheckbox" :aria-checked="!!menuView.shared" @click="act(toggleShared)">
            <UiIcon name="users" :size="14" /><span>{{ L.viewShared }}</span><UiIcon v-if="menuView.shared" name="check" :size="14" class="vt-check" />
          </button>
          <div class="vt-sep" role="separator" />
          <!-- ui-kit: ok — Menüzeile des Ansicht-Menüs -->
          <button type="button" class="vt-mi vt-danger" role="menuitem" @click="act(askDelete)"><UiIcon name="trash" :size="14" /><span>{{ L.viewDelete }}</span></button>
        </template>
        <template v-else-if="menu.kind === 'more'">
          <!-- ui-kit: ok — Menüzeile des Mehr-Menüs -->
          <button v-for="t in more" :key="t.id" type="button" class="vt-mi" role="menuitem" @click="pickMore(t)">
            <UiIcon v-if="t.icon" :name="t.icon" :size="14" /><span>{{ tabName(t) }}</span><span v-if="typeof t.count === 'number'" class="vt-mcount">{{ t.count }}</span>
          </button>
        </template>
      </div>
    </Teleport>

    <ViewNameDialog v-model:open="newDlg" :title="newTitle" :labels="labels" @submit="(p) => V.saveAsTab(p.name, p.shared)" />
    <ViewNameDialog v-model:open="rename.open" :title="L.viewRename ?? ''" :name="rename.name" :with-shared="false" :labels="labels" @submit="(p) => V.rename(rename.id, p.name)" />
    <UiConfirmDialog v-model:open="del.open" tone="error" :title="L.viewDelete" :message="(L.viewDeleteConfirm ?? '').replace('{name}', del.name)"
      :confirm-label="L.viewDelete" @confirm="V.remove(del.id)" />
  </div>
</template>

<script setup lang="ts">
// View-Switcher (Segment-Control): EINE weisse Karte (Rand + leichter Schatten), darin die Reiter, ein gleitender dunkler Aktiv-Marker
// (`--vt-active-bg`/`--vt-active-fg`, Default Tinte/Papier) und ein heller Hover-Marker, der hinter das angehoverte Element gleitet (Reiter, «Mehr», «+»).
// Am Ende «+» (neue Ansicht, nur Icon).
// Gespeicherte Ansichten lassen sich per Ziehen umsortieren (`views.move`). Ältere Beschreibung:
// Ansichten-Zeile der Listen (von UiListToolbar eingebunden, Prop `views`). Eine Ansicht = ein Reiter im GLEICHEN Pill-Stil wie UiTabs
// (geteilte Klassen `.ui-pilltab` / `.ui-pilltab-count` aus theme/base.css; Unterstrich-Reiter, aktiv = bold + Primär-Balken).
// Reihenfolge: Presets (System-Ansichten, unveränderlich, KEIN Menü), dann gespeicherte Ansichten, dann Ghost-Knopf «+ Ansicht» (= «Als neue Ansicht…»).
// Gespeicherte, editierbare Ansichten haben «⋯» (Hover/Fokus, am aktiven Reiter immer; Touch: am aktiven): Umbenennen · Für alle sichtbar · Löschen.
// «Mehr ▾» nur, wenn der Platz nicht reicht (Desktop, Breite gemessen per ResizeObserver) oder für Presets mit `overflow` (aktiv → sichtbar).
// Mobil (≤720px): kein «Mehr», die Zeile scrollt horizontal (weicher Rand), das «⋯»-Menü öffnet als Bottom-Sheet.
// Kein Chevron, kein Klick-auf-aktiv-Menü, kein Dirty-Punkt — Änderungen zeigt UiListViewChanges. Tabs: role="tablist"/"tab" (←/→ bewegen den Fokus),
// Menüs: role="menu", Pfeiltasten/Escape.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { UiListViews, UiListTab } from '../../../composables/useUiListViews'
import type { UiListLabels } from '../../../utils/uiListTypes'
import { UI_LIST_LABELS } from '../../../utils/uiListTypes'
import UiIcon from '../Icon.vue'
import UiConfirmDialog from '../ConfirmDialog.vue'
import ViewNameDialog from './ViewNameDialog.vue'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { useUiFloatingLayer } from '../../../composables/useUiFloatingLayer'
import { uiText } from '../../../utils/uiTextRoles'
const floatingTarget = useFloatingTarget()

const props = defineProps<{ views: UiListViews; labels?: Partial<UiListLabels> }>()
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const V = computed(() => props.views)
const activeKey = computed(() => V.value.activeId ?? '')
const tabName = (t: UiListTab) => (t.id === '' ? L.value.viewAll : t.name)
/** Reiter, die grundsätzlich als Pille erscheinen (Presets mit `overflow` nur, wenn aktiv). */
const cand = computed(() => V.value.tabs.filter((t) => !t.overflow || t.id === activeKey.value))
const hasMenu = (t: UiListTab) => t.kind === 'view' && t.id !== '' && t.canEdit

// ── Platz: welche Reiter passen? (Desktop; `null` = alle zeigen, z.B. mobil oder noch nicht gemessen) ──
const fit = ref<Set<string> | null>(null)
const shown = computed(() => (fit.value ? cand.value.filter((t) => fit.value!.has(t.id)) : cand.value))
const more = computed(() => V.value.tabs.filter((t) => !shown.value.some((s) => s.id === t.id)))
const root = ref<HTMLElement | null>(null)
const measureEl = ref<HTMLElement | null>(null)
function recompute() {
  const el = root.value, m = measureEl.value
  if (!el || !m || (typeof window !== 'undefined' && window.matchMedia?.('(max-width: 720px)').matches)) { fit.value = null; return }
  const W = el.clientWidth
  if (!W) { fit.value = null; return }
  const gap = parseFloat(getComputedStyle(m).columnGap) || 0
  const w = new Map<string, number>()
  m.querySelectorAll<HTMLElement>('[data-mid]').forEach((n) => w.set(n.dataset.mid!, n.getBoundingClientRect().width))
  const addW = (el.querySelector<HTMLElement>('.vt-add')?.getBoundingClientRect().width ?? 0) + 4
  const moreW = m.querySelector<HTMLElement>('[data-mmore]')?.getBoundingClientRect().width ?? 0
  const list = cand.value
  const total = list.reduce((n, t) => n + (w.get(t.id) ?? 0) + gap, 0)
  const forced = V.value.tabs.length > list.length
  if (!forced && total + addW <= W) { fit.value = null; return }
  const avail = W - addW - gap - moreW
  const vis = new Set<string>()
  let used = 0
  const act = list.find((t) => t.id === activeKey.value)
  if (act) { vis.add(act.id); used += (w.get(act.id) ?? 0) + gap }
  for (const t of list) {
    if (t.id === act?.id) continue
    const x = (w.get(t.id) ?? 0) + gap
    if (used + x > avail) break
    vis.add(t.id); used += x
  }
  fit.value = vis
}

// ── Menü (an body teleportiert, position: fixed) ──
const menu = reactive({ kind: '' as '' | 'tab' | 'more', id: '', left: 0, top: 0 })
const menuEl = ref<HTMLElement | null>(null)
let menuTrigger: HTMLElement | null = null
function openMenu(kind: 'tab' | 'more', trigger: HTMLElement, id = '') {
  if (menu.kind === kind && menu.id === id) return closeMenu(true)
  const r = trigger.getBoundingClientRect()
  menuTrigger = trigger
  menu.left = Math.max(8, Math.min(r.left, window.innerWidth - 260 - 8))
  menu.top = r.bottom + 4
  menu.id = id
  menu.kind = kind
  nextTick(() => menuEl.value?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus())
}
function closeMenu(refocus = false) { menu.kind = ''; if (refocus) menuTrigger?.focus() }
// Ebenen-Stapel: ESC schliesst das Menü (Fokus zurück an den Auslöser), im Dialog nur das Menü.
// Klick daneben: pointerdown (Capture), Menü und Auslöser zählen nicht.
useUiFloatingLayer({
  open: () => !!menu.kind,
  onClose: () => closeMenu(true),
  outside: { event: 'pointerdown', inside: () => [menuEl.value, menuTrigger], onOutside: () => closeMenu() },
})
function onKey(e: KeyboardEvent) {
  if (!menu.kind) return
  if (e.key === 'Escape') { e.preventDefault(); return } // schliessen: Stapel (useUiFloatingLayer)
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const items = Array.from(menuEl.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])
    if (!items.length) return
    e.preventDefault()
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]!.focus()
  }
}
const onResize = () => { closeMenu(); recompute() }
function onScrollAny(e: Event) { if (menu.kind && !menuEl.value?.contains(e.target as Node) && !scroller.value?.contains(e.target as Node)) closeMenu() }

// ── Scroll-Zeile (mobil) ──
const scroller = ref<HTMLElement | null>(null)
const edge = reactive({ l: false, r: false })
function measure() {
  const el = scroller.value
  if (!el) return
  edge.l = el.scrollLeft > 2
  edge.r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}
function revealActive() {
  nextTick(() => { scroller.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); measure() })
}
let ro: ResizeObserver | null = null
onMounted(() => {
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', onScrollAny, true)
  window.addEventListener('resize', onResize)
  if (typeof ResizeObserver !== 'undefined' && root.value) { ro = new ResizeObserver(() => { recompute(); measure(); placeThumb() }); ro.observe(root.value) }
  recompute()
  measure()
  revealActive()
  nextTick(placeThumb)
  document.fonts?.ready?.then(placeThumb)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', onScrollAny, true)
  window.removeEventListener('resize', onResize)
  ro?.disconnect()
})
// Namen/Zähler/Aktiv ändern die Breiten → neu messen (nach dem Rendern).
watch(() => V.value.tabs.map((t) => `${t.id}|${t.name}|${t.count ?? ''}|${t.canEdit}`).join('\n') + '#' + activeKey.value, () => { nextTick(() => { recompute(); revealActive(); placeThumb() }) })
watch(() => V.value.tabs.map((t) => t.id).join('|'), () => nextTick(placeThumb))

// ── Tastatur in der Reiterzeile ──
function onTabKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return
  const tabs = Array.from(scroller.value?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])
  const i = tabs.indexOf(document.activeElement as HTMLElement)
  if (i < 0) return
  e.preventDefault()
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
  tabs[n]!.focus()
}

// ── Gleitender Aktiv-Marker ──
const thumb = reactive({ x: 0, w: 0 })
function placeThumb() {
  const el = scroller.value?.querySelector<HTMLElement>('.vt-item.is-on .vt-main')
  if (!el) { thumb.w = 0; return }
  thumb.x = el.offsetLeft + (el.offsetParent === scroller.value ? 0 : (el.offsetParent as HTMLElement | null)?.offsetLeft ?? 0)
  thumb.w = el.offsetWidth
}

// ── Hover-Marker: gleitet hinter das angehoverte Element; beim Hineinfahren erscheint er ohne Gleiten an Ort und Stelle ──
const hov = reactive({ x: 0, w: 0, on: false, jump: true })
function onHover(e: PointerEvent) {
  const sc = scroller.value
  const t = (e.target as HTMLElement).closest?.('.vt-item, .vt-more, .vt-add') as HTMLElement | null
  if (!sc || !t || !sc.contains(t) || drag.on) return
  const r = t.getBoundingClientRect(), rs = sc.getBoundingClientRect()
  hov.jump = !hov.on
  hov.x = r.left - rs.left - sc.clientLeft + sc.scrollLeft
  hov.w = r.width
  hov.on = true
  if (hov.jump) requestAnimationFrame(() => { hov.jump = false })
}
function onHoverLeave() { hov.on = false }

// ── Umsortieren per Ziehen (gespeicherte Ansichten; Pointer, 6px-Schwelle, Maus + Touch-Stift) ──
const drag = reactive({ id: '', on: false, over: null as string | null })
let dragStart = 0, suppressClick = false
function onItemDown(e: PointerEvent, t: UiListTab) {
  if (t.kind !== 'view' || t.id === '' || e.button !== 0 || (e.target as HTMLElement).closest('.vt-kebab')) return
  if (e.pointerType === 'touch') return // Touch scrollt die Zeile
  drag.id = t.id; drag.on = false; dragStart = e.clientX
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', onDragEnd)
}
function onDragMove(e: PointerEvent) {
  if (!drag.on && Math.abs(e.clientX - dragStart) < 6) return
  drag.on = true
  const items = Array.from(scroller.value?.querySelectorAll<HTMLElement>('.vt-item.is-sortable') ?? []).filter((n) => n.dataset.tid !== drag.id)
  let over: string | null = ''
  for (const n of items) { const r = n.getBoundingClientRect(); if (e.clientX < r.left + r.width / 2) { over = n.dataset.tid!; break } }
  drag.over = over
}
function onDragEnd() {
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragEnd)
  if (drag.on) { suppressClick = true; setTimeout(() => { suppressClick = false }, 0); V.value.move(drag.id, drag.over || null) }
  drag.id = ''; drag.on = false; drag.over = null
  nextTick(placeThumb)
}
function onTabClick(t: UiListTab) { if (!suppressClick) onTab(t) }
onBeforeUnmount(() => { window.removeEventListener('pointermove', onDragMove); window.removeEventListener('pointerup', onDragEnd) })

// ── Aktionen ──
function onTab(t: UiListTab) { closeMenu(); if (t.id !== activeKey.value) V.value.select(t.id) }
function pickMore(t: UiListTab) { closeMenu(); V.value.select(t.id) }
const newDlg = ref(false)
const rename = reactive({ open: false, id: '', name: '' })
const del = reactive({ open: false, id: '', name: '' })
const newTitle = computed(() => (L.value.viewNewTab ?? '').replace('…', ''))
const menuView = computed(() => V.value.views.find((v) => v.id === menu.id) ?? null)
const act = (fn: () => void) => { closeMenu(); fn() }
function askRename() { const v = menuView.value; if (v) Object.assign(rename, { open: true, id: v.id, name: v.name }) }
function askDelete() { const v = menuView.value; if (v) Object.assign(del, { open: true, id: v.id, name: v.name }) }
function toggleShared() { const v = menuView.value; if (v) V.value.setShared(v.id, !v.shared) }
</script>

<style scoped>
.ui-list-views-menu { position: relative; min-width: 0; max-width: 100%; }
.ui-list-views-menu { --vt-pad: 3px; --vt-r: var(--radius-m); --vt-h: calc(var(--ctl-s, 36px) - 2 * var(--vt-pad));
  --vt-active-bg: var(--neu); --vt-active-fg: var(--sur); --vt-hover-bg: var(--pri-25); }
/* Switcher: EINE weisse Karte, Reiter + Marker + «+» innen; Radien konzentrisch (innen = aussen − Innenabstand). Reiter selbst haben KEINEN
   eigenen Hintergrund — Aktiv (dunkel) und Hover (hell) sind je ein gleitender Marker hinter den Reitern. */
.vt-scroll { position: relative; display: flex; align-items: stretch; gap: 2px; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; flex-wrap: nowrap; width: max-content; max-width: 100%;
  padding: var(--vt-pad); background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--vt-r);
  box-shadow: 0 1px 2px var(--neu-25); }
.vt-thumb, .vt-hover { position: absolute; z-index: 0; top: var(--vt-pad); left: 0; height: var(--vt-h); border-radius: calc(var(--vt-r) - var(--vt-pad)); opacity: 0; pointer-events: none;
  transition: transform 220ms cubic-bezier(.3, .7, .2, 1), width 220ms cubic-bezier(.3, .7, .2, 1), opacity 150ms ease; }
.vt-thumb { background: var(--vt-active-bg); box-shadow: 0 1px 3px var(--neu-25); }
.vt-hover { background: var(--vt-hover-bg); }
.vt-hover.jump { transition: opacity 150ms ease; }
.vt-thumb.is-on, .vt-hover.is-on { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .vt-thumb, .vt-hover { transition: none; } }
.vt-scroll > :not(.vt-thumb, .vt-hover) { position: relative; z-index: 1; }
.vt-thumb { z-index: 1; }
.vt-scroll > .vt-item, .vt-scroll > .vt-more, .vt-scroll > .vt-add { z-index: 2; }
.vt-main { min-height: var(--vt-h); padding-block: 0; border-radius: calc(var(--vt-r) - var(--vt-pad)); }
.vt-main.ui-pilltab, .vt-more.ui-pilltab, .vt-add { background: transparent !important; }
.vt-main.is-active { color: var(--vt-active-fg); transition: color 180ms ease; }
.vt-main.is-active :deep(.ui-pilltab-count), .vt-main.is-active .ui-pilltab-count { background: color-mix(in srgb, var(--vt-active-fg) 25%, transparent); color: var(--vt-active-fg); }
.vt-item.is-sortable { cursor: grab; }
.vt-item.is-drag { opacity: .55; }
.vt-item.drop-before::before, .vt-endmark { content: ''; position: absolute; left: -2px; top: 4px; bottom: 4px; width: 2px; border-radius: 1px; background: var(--pri); }
.vt-endmark { position: relative; left: auto; top: auto; bottom: auto; align-self: stretch; margin: var(--space-xxs) -1px; }
.vt-scroll::-webkit-scrollbar { display: none; }
/* Weicher Rand, wo die Zeile weiterläuft (mobil). */
.ui-list-views-menu.edge-r .vt-scroll { -webkit-mask-image: linear-gradient(to right, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to right, var(--neu) calc(100% - 28px), transparent); }
.ui-list-views-menu.edge-l .vt-scroll { -webkit-mask-image: linear-gradient(to left, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to left, var(--neu) calc(100% - 28px), transparent); }
.ui-list-views-menu.edge-l.edge-r .vt-scroll { -webkit-mask-image: linear-gradient(to right, transparent, var(--neu) 28px, var(--neu) calc(100% - 28px), transparent); mask-image: linear-gradient(to right, transparent, var(--neu) 28px, var(--neu) calc(100% - 28px), transparent); }
/* Reiter-Look kommt aus .ui-pilltab (theme/base.css) — hier nur Listen-Besonderheiten. */
.vt-item { position: relative; display: inline-flex; align-items: stretch; flex-shrink: 0; }
.vt-item.has-menu .vt-main { padding-right: 36px; } /* Platz fürs «⋯» (immer reserviert → kein Springen beim Hover) */
.vt-name { max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
.vt-more { padding-right: var(--space-s); min-height: var(--vt-h); border-radius: calc(var(--vt-r) - var(--vt-pad)); }
.vt-main, .vt-more { font-family: var(--font-heading); }
.vt-kebab { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); display: inline-flex; align-items: center; justify-content: center; width: 26px; height: calc(var(--vt-h) - 8px); padding: 0;
  border: 0; border-radius: calc(var(--vt-r) - var(--vt-pad) - 3px); background: none; color: inherit; cursor: pointer; opacity: 0; transition: opacity var(--transition), background-color var(--transition); }
.vt-item.is-on .vt-kebab { opacity: .85; color: var(--vt-active-fg); }
.vt-item:hover .vt-kebab, .vt-kebab:focus-visible, .vt-kebab[aria-expanded="true"] { opacity: 1; }
.vt-kebab:hover, .vt-kebab[aria-expanded="true"] { background: color-mix(in srgb, currentColor 25%, transparent); }
.vt-item:not(.is-on) .vt-kebab { color: var(--neu); }
@media (hover: none) { .vt-item:not(.is-on) .vt-kebab { display: none; } .vt-item.is-on .vt-kebab { opacity: .85; } }
.vt-more { gap: var(--space-xxs); }
.vt-add { flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; width: var(--vt-h); height: var(--vt-h); padding: 0; border: 0; border-radius: calc(var(--vt-r) - var(--vt-pad));
  background: transparent; color: var(--neu); cursor: pointer; transition: background-color 125ms ease; }
.vt-add:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.vt-main:focus-visible, .vt-more:focus-visible, .vt-kebab:focus-visible { outline: 2px solid var(--pri); outline-offset: 2px; }
/* Mess-Zeile: aus dem Fluss, unsichtbar, gleiche Abstände wie die echte Zeile. */
.vt-measure { position: absolute; left: 0; top: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none; display: flex; flex-wrap: nowrap; gap: var(--tab-gap); }
.vt-menu { position: fixed; z-index: var(--z-popover, 2200); min-width: 220px; max-width: min(340px, 92vw); max-height: 60vh; overflow-y: auto; padding: var(--space-xxs);
  background: var(--sur, var(--sur)); border: 1px solid var(--neu-25); border-radius: var(--radius-m); box-shadow: var(--shadow-l); color: var(--neu); }
.vt-mi { display: flex; align-items: center; gap: var(--space-xs); width: 100%; padding: var(--spacing-xs) 10px; min-height: 32px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: calc(var(--radius-m) - 2px); }
.vt-mi > span:not(.vt-mcount) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vt-mcount { font-variant-numeric: tabular-nums; color: var(--neu); }
.vt-mi:hover, .vt-mi:focus-visible { background: var(--fill-hover); outline: none; }
.vt-danger { color: var(--error, inherit); }
.vt-check { flex-shrink: 0; }
.vt-sep { height: 1px; background: var(--neu-25); margin: var(--space-xxs) 0; } /* neu-line */
@media (max-width: 720px) {
  .vt-measure { display: none; }
  .vt-scroll { padding-top: var(--spacing-xs); padding-bottom: var(--spacing-xs); } /* Platz für die 44px-Trefferfläche der Reiter */
  .vt-add, .vt-more { min-height: 44px; }
  .vt-add { width: 44px; }
  .vt-main { min-height: 44px; }
  /* Bottom-Sheet statt Dropdown. */
  .vt-menu { left: 0 !important; right: 0; top: auto !important; bottom: 0; max-width: none; border-radius: var(--radius-m) var(--radius-m) 0 0; padding-bottom: calc(var(--spacing-xs) + var(--safe-bottom)); }
  .vt-mi { min-height: 44px; }
}
</style>
