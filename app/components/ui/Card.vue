<!-- @kit gruppe="Layout / Karten/Kacheln" zweck="Standard-Karte als Container; auch aufklappbar (collapse) und hervorgehoben (tone highlight)." statt="Klickbare Kachel/Raster-Element → UiTile; Zeile mit Aktionen → UiRowCard; nur Rahmen für Tab-Inhalt → LayoutTabPanel." beispiel="<UiCard title='Details' pad='lg'> Inhalt </UiCard>" -->
<template>
  <!-- Collapsible variant: a card whose body folds behind a summary row.
       div+button (not native <details>) so the body can be height-animated
       reliably across engines — it stays mounted and folds via JS-measured
       height in the <Transition> hooks below. -->
  <div
    v-if="collapse"
    class="ui-card ui-card--collapse"
    :class="[{ 'ui-card--highlight': tone === 'highlight', 'is-open': isOpen, 'is-connected': connected, 'is-static': !canExpand() }, accentClass]"
  >
    <div class="uc-summary">
      <!-- lint-conventions: ok — div trigger (not <button>) so the actions/trailing
           slots may carry their own buttons/kebab without button-in-button nesting -->
      <div
        class="uc-trigger"
        :role="canExpand() ? 'button' : undefined"
        :tabindex="canExpand() ? 0 : undefined"
        :aria-expanded="canExpand() ? isOpen : undefined"
        @click="canExpand() && toggle()"
        @keydown.enter.space.prevent="canExpand() && toggle()"
      >
        <UiIcon v-if="canExpand()" name="chevron-down" :size="16" class="uc-chev" />
        <span class="uc-text">
          <span class="uc-title" :class="uiText('title-card')"><slot name="title">{{ title }}</slot></span>
          <span v-if="meta || $slots.meta" class="uc-meta" :class="uiText('meta')"><slot name="meta">{{ meta }}</slot></span>
        </span>
      </div>
      <span v-if="$slots.actions || $slots.trailing" class="uc-actions" @click.stop>
        <slot name="actions" />
        <slot name="trailing" />
      </span>
    </div>
    <div v-if="$slots.peek" class="uc-peek"><slot name="peek" /></div>
    <Transition
      v-if="canExpand()"
      @enter="onEnter"
      @after-enter="onAfterEnter"
      @before-leave="onBeforeLeave"
      @leave="onLeave"
    >
      <div v-show="isOpen" class="uc-reveal">
        <div class="uc-body"><slot /></div>
      </div>
    </Transition>
  </div>

  <!-- Default variant: plain card box (polymorphic via `as`). -->
  <component
    :is="resolvedTag"
    v-else
    class="ui-card"
    :class="[padClass, accentClass, { 'ui-card--highlight': tone === 'highlight', 'is-connected': connected, 'is-flush': flush, 'is-clickable': clickable, 'ui-card--dashed': variant === 'dashed' }]"
  >
    <slot />
  </component>
</template>

<script setup lang="ts">
import { Comment, computed, ref, resolveComponent, useAttrs, useSlots } from 'vue'
import { useUiCollapseTransition } from '../../composables/useUiCollapseTransition'
import { uiTone } from '../../utils/uiVariants'
import { uiText } from '../../utils/uiTextRoles'

// kit-standard: kontrolliert — Mit `open`-Prop strikt kontrolliert (Klick meldet nur, Test «controlled»); ohne Prop klappt die Karte über eigenen Zustand.
const props = withDefaults(defineProps<{
  /**
   * Internal padding. `true`/`'sm'` = compact (integration-row rhythm),
   * `'lg'` = the standard card padding (matches the legacy global `.card`),
   * `false` = none. (Ignored when `collapse`.)
   */
  pad?: boolean | 'sm' | 'lg'
  /** Green-tinted border — use when the card represents a connected integration */
  connected?: boolean
  /** No overflow clip — for cards where children must escape the border-radius */
  flush?: boolean
  /**
   * Root element/component to render as — keeps card styling while preserving
   * semantics (e.g. 'section', 'li', 'details', 'NuxtLink'). Default 'div'.
   */
  as?: string
  /**
   * Opt-in Hervorhebung: `'highlight'` = dezente flache Primär-Tönung und getönter Rahmen
   * (kombinierbar mit `pad`, `flush`, `collapse`). Default `'neutral'` = unverändert.
   * @deprecated `default` — nutze 'neutral' (wirkt gleich).
   */
  tone?: 'neutral' | 'highlight' | 'default'
  /** Collapsible accordion card — body folds behind a summary row. */
  collapse?: boolean
  /** `'dashed'` = gestrichelter Rahmen, transparente Fläche (Platzhalter). Kombinierbar mit `pad`. Default = unverändert. */
  variant?: 'default' | 'dashed'
  /** Statusstreifen links (3px) in der Tonfarbe; gilt auch für `collapse`. */
  accent?: 'primary' | 'success' | 'warning' | 'error' | 'info'
    /** @deprecated nutze 'error' (rendert gleich). */
    | 'danger'
  /** Summary title (collapse mode; or use #title slot) */
  title?: string
  /** Muted sub-label under the title (collapse mode; or use #meta slot) */
  meta?: string
  /** Controlled open state (collapse mode). Omit for self-managed. */
  open?: boolean
  /**
   * Force-disable expansion in collapse mode (no chevron, summary not
   * interactive). When omitted, the card auto-degrades to a static row if it
   * has no body content — so a list can mix expandable + status-only rows.
   */
  collapsible?: boolean
}>(), {
  pad: false,
  connected: false,
  flush: false,
  as: 'div',
  tone: 'neutral',
  collapse: false,
  variant: 'default',
  accent: undefined,
  // Explicit `undefined` defaults so an *absent* boolean prop stays undefined
  // instead of Vue's Boolean-prop coercion to `false`:
  //  - collapsible: undefined → auto-degrade via hasBody (else never expandable)
  //  - open: undefined → self-managed (else isOpen is pinned to `false` and an
  //    uncontrolled card never toggles open)
  collapsible: undefined,
  open: undefined,
})

const emit = defineEmits<{
  /** `ev.target.open` carries the new state — mirrors the old <details> event shape. */
  toggle: [ev: { target: { open: boolean } }]
  'update:open': [value: boolean]
}>()

// `<component :is="'NuxtLink'">` (a bare string) renders a literal <nuxtlink>
// element instead of resolving to the real component — no <a href>, so no
// navigation and no native pointer. Resolve it to the component object so the
// card renders as a proper anchor.
const resolvedTag = computed(() =>
  props.as === 'NuxtLink' ? resolveComponent('NuxtLink') : props.as,
)

// A default card is clickable when rendered as a link/button, or when a click
// handler is attached — in any of those cases it should show cursor:pointer.
const attrs = useAttrs()
const clickable = computed(() => {
  const a = String(props.as || 'div').toLowerCase()
  return a === 'a' || a === 'nuxtlink' || a === 'button' || !!attrs.onClick
})

// Soll-Wert `error` → bestehende Klasse `accent-danger`; zusätzlich die Vertrags-Klasse `ui-card--<ton>`.
const accentClass = computed(() => (props.accent ? ['has-accent', `accent-${props.accent === 'error' ? 'danger' : props.accent}`, `ui-card--${uiTone(props.accent)}`] : []))

const padClass = computed(() => {
  if (props.pad === 'lg') return 'is-padded-lg'
  if (props.pad === 'sm' || props.pad === true) return 'is-padded'
  return ''
})

// --- collapse mode (merged from the former UiCollapseCard) ---
const slots = useSlots()
// A collapse card expands only when it actually has body content (and isn't
// explicitly opted out). Lets a list render expandable + status-only rows with
// the same component — status rows just drop the chevron and click target.
// These are plain functions (not computeds) so they re-evaluate on every render
// — a computed would cache the first result (often "empty" while the card is
// still loading its async body) and never recompute, stranding the row static.
function hasBody(): boolean {
  const nodes = slots.default?.() ?? []
  return nodes.some((n) => n.type !== Comment && !(Array.isArray(n.children) && n.children.length === 0))
}
function canExpand(): boolean {
  return props.collapsible !== false && hasBody()
}

const internalOpen = ref(false)
const isOpen = computed(() => (props.open === undefined ? internalOpen.value : props.open))

function toggle() {
  const next = !isOpen.value
  if (props.open === undefined) internalOpen.value = next
  emit('update:open', next)
  emit('toggle', { target: { open: next } })
}

// Height-Fold: gemessene Höhe animiert 0 ↔ auto — gemeinsam mit UiAccordion.
const { onEnter, onAfterEnter, onBeforeLeave, onLeave } = useUiCollapseTransition()
</script>

<style scoped>
.ui-card {
  border: 1px solid var(--c-card-bd, var(--neu-25));
  border-radius: var(--c-card-radius, var(--radius-m));
  background: var(--c-card-bg, var(--sur));
  overflow: hidden;
  transition: border-color 0.15s;
}
.ui-card.is-padded {
  padding: 10px var(--space-s);
}
.ui-card.is-padded-lg {
  padding: var(--c-card-pad, var(--space-l));
}
@media (max-width: 640px) {
  .ui-card.is-padded-lg { padding: var(--c-card-pad, var(--space-m)); }
}
.ui-card.is-connected {
  border-color: var(--success-25);
}
.ui-card.is-flush {
  overflow: visible;
}
.ui-card.is-clickable {
  cursor: pointer;
}

/* tone="highlight" — nach den Basisregeln, vor collapse-Hover (Rahmen bleibt getönt). */
.ui-card.ui-card--highlight,
.ui-card--collapse.ui-card--highlight {
  background:
    linear-gradient(var(--pri-25), var(--pri-25)),
    var(--sur);
  border-color: var(--pri-25);
}

/* variant="dashed" */
.ui-card.ui-card--dashed { border-style: dashed; background: transparent; }

/* accent — Statusstreifen links */
.ui-card.has-accent { border-left-width: 3px; }
.ui-card.accent-primary { border-left-color: var(--pri); }
.ui-card.accent-success { border-left-color: var(--success); }
.ui-card.accent-warning { border-left-color: var(--warning); }
.ui-card.accent-danger { border-left-color: var(--error); }
.ui-card.accent-info { border-left-color: var(--info); }

/* collapse #peek — bleibt auch zugeklappt sichtbar */
.uc-peek { padding: 0 var(--space-l) var(--space-m); }

/* ── collapse variant (merged from UiCollapseCard) ── */
/* Same surface as the default card (bg-paper), not the brighter bg-surface.
   overflow:visible so a kebab/popover in the summary row can escape the card
   border; the body fold is clipped by .uc-reveal's own overflow:hidden. */
.ui-card--collapse { background: var(--c-card-bg, var(--sur)); overflow: visible; }
.ui-card--collapse:hover,
.ui-card--collapse.is-open { border-color: var(--neu-50); }

.uc-summary {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-s);
  padding: var(--space-m) var(--space-l);
  transition: background var(--transition);
  /* The card is overflow:visible (so kebabs can escape), so the hover bg won't
     be clipped to the card's rounded corners — round the summary itself. When
     open, the body sits below, so drop the bottom corners. */
  border-radius: var(--radius-m);
}
.ui-card--collapse.is-open > .uc-summary {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}
.ui-card--collapse:not(.is-static) > .uc-summary:hover { background: var(--fill-hover); }
.uc-trigger {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 16px 1fr;
  align-items: center;
  gap: var(--space-s);
  cursor: pointer;
  user-select: none;
  text-align: start;
}
.ui-card--collapse.is-static > .uc-summary > .uc-trigger {
  grid-template-columns: 1fr;
  cursor: default;
}
.uc-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--spacing-xs);
  flex-shrink: 0;
}

/* Height-fold of the body — driven by JS-measured height in the
   <Transition> hooks (engine-independent, unlike ::details-content). */
.uc-reveal {
  overflow: hidden;
  transition:
    height 220ms var(--ease),
    opacity 180ms var(--ease);
}

.uc-chev {
  color: var(--neu);
  transform: rotate(-90deg);
  transition: transform var(--transition), color var(--transition);
}
.ui-card--collapse.is-open > .uc-summary .uc-chev {
  transform: rotate(0deg);
  color: var(--neu);
}

.uc-text {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 2px var(--space-s);
  min-width: 0;
}
.uc-title {
  letter-spacing: var(--tracking-tight);
  color: var(--neu);
}
.uc-meta { color: var(--neu); }

.uc-body {
  padding: var(--space-m) var(--space-l) var(--space-l);
  display: flex;
  flex-direction: column;
  gap: var(--space-m);
  border-top: 1px solid var(--neu-25);
}
</style>
