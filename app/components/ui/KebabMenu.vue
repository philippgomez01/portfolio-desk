<!-- @kit gruppe="Navigation / Menüs" zweck="Aktionen-Menü per Dreipunkt-Knopf oder Text-Trigger mit Chevron (Switcher), mit Untermenü und Häkchen." statt="Auswahl mit Erklärtexten/Abschnitten/gesperrten Optionen → UiOptionMenu; Wert im Formular → UiInput select" beispiel="<UiKebabMenu :items='[{ label: `Bearbeiten`, action: edit }, { label: `Löschen`, danger: true, action: remove }]' />" -->
<template>
  <details ref="detailsEl" class="ui-kebab-menu kebab" @click.stop @toggle="onToggle">
    <summary v-tooltip="title" class="kebab-trigger" :class="{ 'kebab-trigger--label': label }" :aria-label="title">
      <UiIcon :name="icon" :size="label ? 14 : 16" />
      <template v-if="label">
        <span class="kebab-trigger-label" :class="uiText('button')">{{ label }}</span>
        <UiIcon name="chevron-down" :size="13" class="kebab-trigger-chevron" />
      </template>
    </summary>
    <ul ref="menuEl" class="kebab-menu" :class="{ 'kebab-menu--placing': placing }" :style="menuStyle" role="menu">
      <template v-for="(item, i) in items" :key="i">
        <li v-if="item.dividerBefore" class="kebab-divider" role="separator" />
        <li role="menuitem">
          <button
            type="button"
            class="kebab-item"
            :class="{ 'kebab-item--danger': item.danger, 'kebab-item--active': item.active }"
            :disabled="item.disabled"
            :aria-expanded="item.children?.length ? openSub === i : undefined"
            @click="item.children?.length ? toggleSub(i) : onItemClick(item)"
          >
            <UiIcon v-if="item.icon" :name="item.icon" :size="14" />
            <span class="kebab-label-wrap" :class="uiText('menu')">
              {{ item.label }}
              <span v-if="item.sub" class="kebab-item-sub" :class="uiText('hint')">{{ item.sub }}</span>
            </span>
            <UiIcon v-if="item.active" name="check" :size="14" class="kebab-item-check" />
            <UiIcon v-if="item.children?.length" :name="openSub === i ? 'chevron-down' : 'chevron-right'" :size="14" class="kebab-item-check" />
          </button>
          <ul v-if="item.children?.length && openSub === i" class="kebab-sub" role="menu">
            <li v-for="(c, j) in item.children" :key="j" role="menuitem">
              <button type="button" class="kebab-item" :class="{ 'kebab-item--danger': c.danger, 'kebab-item--active': c.active }" :disabled="c.disabled" @click="onItemClick(c)">
                <UiIcon v-if="c.icon" :name="c.icon" :size="14" />
                <span class="kebab-label-wrap" :class="uiText('menu')">{{ c.label }}</span>
              </button>
            </li>
          </ul>
        </li>
      </template>
    </ul>
  </details>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { useUiFloatingLayer } from '../../composables/useUiFloatingLayer'
import { uiText } from '../../utils/uiTextRoles'

export interface KebabItem {
  label: string
  sub?: string
  icon?: string
  disabled?: boolean
  dividerBefore?: boolean
  danger?: boolean
  /** Aktuell gewählter Eintrag (Häkchen rechts) — für Switcher-Menüs. */
  active?: boolean
  href?: string
  action?: () => void
  /** Untermenü: Klick klappt die Einträge darunter (eingerückt) auf; `action` des Elterneintrags entfällt. */
  children?: KebabItem[]
}

// Default = Kebab (drei Punkte, Aktionen-Menü). Mit `label` wird der Trigger
// eine Text-Schaltfläche mit Chevron — z.B. Workspace-/Eigentümer-Switcher im
// Header: gleicher Menü-Körper, nur der Auslöser zeigt den aktuellen Wert.
const props = withDefaults(defineProps<{
  items: KebabItem[]
  title?: string
  label?: string
  icon?: string
}>(), {
  title: 'Aktionen',
  icon: 'dots-vertical',
})

const detailsEl = ref<HTMLDetailsElement | null>(null)
const menuEl = ref<HTMLUListElement | null>(null)
const router = useRouter()

// Menü immer vollständig im Fenster: beim Öffnen wird die natürliche Lage
// (CSS: unter dem Trigger, rechts- bzw. per Override linksbündig) gemessen
// und als position:fixed in den Viewport geklemmt — unten zu wenig Platz →
// nach oben aufklappen, seitlich hinausragend → einrücken. fixed entkommt
// dabei auch overflow:hidden von Eltern (z.B. Chat-Panel im Dock).
const VIEWPORT_GAP = 8
const menuStyle = ref<Record<string, string> | undefined>()
const placing = ref(false)

function place() {
  const details = detailsEl.value
  const menu = menuEl.value
  if (!details?.open || !menu) return
  // Zurück auf die CSS-Lage, um die natürliche Position zu messen.
  menu.style.cssText = ''
  const trigger = details.querySelector('summary')!.getBoundingClientRect()
  const natural = menu.getBoundingClientRect()
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  const w = natural.width
  const spaceBelow = vh - trigger.bottom - VIEWPORT_GAP - 4
  const spaceAbove = trigger.top - VIEWPORT_GAP - 4
  let h = natural.height
  let top = natural.top
  let maxHeight: number | undefined
  if (natural.bottom > vh - VIEWPORT_GAP) {
    if (spaceAbove > spaceBelow) {
      if (h > spaceAbove) { h = spaceAbove; maxHeight = spaceAbove }
      top = trigger.top - 4 - h
    } else {
      maxHeight = spaceBelow
    }
  }
  const left = Math.min(Math.max(natural.left, VIEWPORT_GAP), Math.max(VIEWPORT_GAP, vw - w - VIEWPORT_GAP))
  const style: Record<string, string> = {
    position: 'fixed',
    top: `${top}px`,
    left: `${left}px`,
    right: 'auto',
    bottom: 'auto',
  }
  if (maxHeight !== undefined) {
    style['max-height'] = `${Math.max(maxHeight, 80)}px`
    style['overflow-y'] = 'auto'
  }
  Object.assign(menu.style, style)
  // Hat ein Vorfahre einen eigenen Containing Block für fixed (transform,
  // contain — z.B. <body> bei angedocktem Chat-Seitenpanel), liegt das Menü
  // versetzt: Abweichung messen und ausgleichen.
  const placed = menu.getBoundingClientRect()
  style.top = `${top - (placed.top - top)}px`
  style.left = `${left - (placed.left - left)}px`
  menuStyle.value = style
}

// Offen-Zustand des <details> (das `toggle`-Event kommt asynchron, darum beim Schliessen sofort mitführen).
const isOpen = ref(false)
function closeMenu() {
  isOpen.value = false
  detailsEl.value?.removeAttribute('open')
}

function onToggle() {
  isOpen.value = !!detailsEl.value?.open
  if (detailsEl.value?.open) {
    placing.value = true
    menuStyle.value = undefined
    openSub.value = null
    nextTick(() => {
      place()
      placing.value = false
    })
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
  } else {
    menuStyle.value = undefined
    window.removeEventListener('scroll', place, true)
    window.removeEventListener('resize', place)
  }
}

const openSub = ref<number | null>(null)
function toggleSub(i: number) {
  openSub.value = openSub.value === i ? null : i
  // Höhe hat sich geändert → Lage im Fenster neu klemmen.
  nextTick(place)
}

function onItemClick(item: KebabItem) {
  closeMenu()
  if (item.href) { router.push(item.href); return }
  item.action?.()
}

// Ebenen-Stapel (ESC schliesst das Menü, im Dialog nur das Menü) + Klick daneben (click, Capture-Phase wie bisher).
useUiFloatingLayer({
  open: () => isOpen.value,
  onClose: closeMenu,
  outside: { event: 'click', inside: () => [detailsEl.value] },
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
})
</script>

<style scoped>
.kebab {
  position: relative;
}

.kebab-trigger {
  list-style: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-m);
  background: transparent;
  color: var(--neu);
  border: 1px solid transparent;
  cursor: pointer;
  transition: background-color var(--transition), color var(--transition);
}
.kebab-trigger::-webkit-details-marker { display: none; }
/* Touch: Trefferfläche ≥ 44px, Knopf bleibt optisch 28px */
@media (max-width: 720px), (pointer: coarse) {
  .kebab-trigger { position: relative; }
  .kebab-trigger:not(.kebab-trigger--label)::after { content: ''; position: absolute; inset: -8px; }
}
.kebab-trigger::marker { display: none; }
.kebab-trigger:hover {
  background: var(--sur);
  color: var(--neu);
}
/* Text-Trigger (label gesetzt): Icon + aktueller Wert + Chevron, Ghost-
   Button-Höhe, damit er neben UiButton/UiIconButton im Header sitzt. */
.kebab-trigger--label {
  width: auto;
  height: var(--ctl-s);
  gap: var(--spacing-xs);
  padding: 0 var(--space-s);
  border-color: var(--neu-50);
  color: var(--neu);
  white-space: nowrap;
}
.kebab-trigger-label { max-width: 220px; overflow: hidden; text-overflow: ellipsis; }
.kebab-trigger-chevron { color: var(--neu); transition: transform var(--transition); }
.kebab[open] .kebab-trigger-chevron { transform: rotate(180deg); }
.kebab[open] .kebab-trigger--label { background: var(--sur); }

.kebab-menu {
  user-select: none;
  max-height: min(60dvh, 420px);
  overflow-y: auto;
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 100;
  min-width: 160px;
  background: var(--sur);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-m);
  padding: var(--space-xxs);
  margin: 0;
  list-style: none;
}

.kebab-menu--placing {
  visibility: hidden;
}

.kebab-item {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  width: 100%;
  padding: var(--spacing-xs) 10px;
  border-radius: calc(var(--radius-m) - 2px);
  background: transparent;
  color: var(--neu);
  border: none;
  cursor: pointer;
  text-decoration: none;
  white-space: nowrap;
}
.kebab-label-wrap {
  display: flex;
  flex-direction: column;
  gap: 1px;
  text-align: left;
  min-width: 0;
}
.kebab-item-sub {
  color: var(--neu);
  white-space: normal;
}
.kebab-item:hover:not(:disabled) {
  background: var(--sur);
}
.kebab-item:disabled {
  opacity: .5;
  cursor: not-allowed;
}
.kebab-sub { list-style: none; margin: 0; padding: 0 0 0 var(--space-m); max-height: 40vh; overflow-y: auto; }
.kebab-item--active {
  background: var(--pri-25);
}
.kebab-item-check {
  margin-left: auto;
  flex-shrink: 0;
  color: var(--neu);
}
.kebab-item--danger {
  color: var(--error);
}
.kebab-item--danger:hover:not(:disabled) {
  background: var(--error-25);
}

.kebab-divider {
  height: 1px;
  background: var(--neu-25); /* neu-line */
  margin: var(--space-xxs) 0;
}
</style>
