<!-- @kit gruppe="Anzeige / Badges/Status" zweck="Kleine runde Zahl (ungelesen, Anzahl) mit Deckel «99+»; floating hängt sie oben rechts an, ring trennt sie vom Icon." statt="Text-Etikett/Status → UiPill; reiner Punkt ohne Zahl → UiStatusDot." beispiel="<UiCountBadge :count='unread' tone='error' size='sm' floating hide-zero />" -->
<template>
  <span
    v-if="!hideZero || count > 0"
    class="ui-count-badge"
    :class="[uiText('hint-strong'), `tone-${toneClass}`, `ui-count-badge--${uiTone(tone)}`, `ui-count-badge--${size}`, { 'is-floating': floating, 'is-pill': label.length > 1, 'is-ring': ring }]"
    :aria-label="`${count}`"
  >{{ label }}</span>
</template>

<script lang="ts">
/** Zähler-Text mit Deckel («99+») — dieselbe Regel wie das Badge, für Stellen, die nur Text brauchen (z. B. `count` im SegmentedPicker). */
export function countBadgeLabel(count: number, max = 99): string {
  return count > max ? `${max}+` : String(count)
}
</script>

<script setup lang="ts">
// Kleine runde Zahl; ab 2 Ziffern Pille; ab `max` «99+» — das «99+»-Rechnen gibt es im Kit nur hier.
// `floating`: absolut oben rechts am Elternelement — das Elternelement braucht `position: relative`.
// Andere Ecke/Lage: eigene Klasse am Badge mit `position`/`top`/`left` … (ohne `floating`).
// Feinjustage per CSS-Variable am Badge: --ui-count-badge-top / --ui-count-badge-right (Versatz bei `floating`, -6px),
// --ui-count-badge-pad (Innenabstand der Pille), --ui-count-badge-ring (Ringbreite, 2px). Andere Schriftgrösse: spezifischer Selektor im Aufrufer.
import { computed } from 'vue'
import { uiTone } from '../../utils/uiVariants'
import { uiText } from '../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  count: number
  /**
   * Farbe im Kit-Wortschatz `neutral | primary | info | success | warning | error`.
   * `default` (= neutral) und `danger` (= error) sind die alten Namen und bleiben gültig.
   */
  tone?: 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'error'
    /** @deprecated → `neutral` */
    | 'default'
    /** @deprecated → `error` */
    | 'danger'
  /** Absolut oben rechts am Elternelement (das braucht `position: relative`). */
  floating?: boolean
  /** Deckel: grössere Zahlen werden «max+». */
  max?: number
  /** `md` = 18 px (Standard), `sm` = 16 px (Dock-/Rail-Knöpfe). */
  size?: 'sm' | 'md'
  /** Ring in Flächenfarbe, wenn das Badge über einem Icon/Avatar schwebt. */
  ring?: boolean
  /** Bei 0 (oder weniger) nichts anzeigen. */
  hideZero?: boolean
}>(), { tone: 'neutral', max: 99, size: 'md' })

// Neue Ton-Namen landen auf derselben Klasse wie die alten (gleiche Optik, gleiche DOM-Klasse für alte Werte).
const TONE_CLASS: Record<string, string> = { neutral: 'default', error: 'danger' }
const toneClass = computed(() => TONE_CLASS[props.tone] ?? props.tone)

const label = computed(() => countBadgeLabel(props.count, props.max))
</script>

<style scoped>
.ui-count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 18px;
  height: 18px;
  border-radius: 9px;
  line-height: var(--lh-none);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ui-count-badge.is-pill { padding: 0 var(--ui-count-badge-pad, 6px); }
.ui-count-badge--sm { min-width: 16px; height: 16px; border-radius: var(--radius-pill); }
.ui-count-badge--sm.is-pill { padding: 0 var(--ui-count-badge-pad, 4px); }
.ui-count-badge.is-ring { border: var(--ui-count-badge-ring, 2px) solid var(--sur); }
.ui-count-badge.is-floating { position: absolute; top: var(--ui-count-badge-top, -6px); right: var(--ui-count-badge-right, -6px); }
.tone-default { background: var(--neu); color: var(--sur); }
.tone-primary { background: var(--pri); color: var(--sur); }
.tone-info { background: var(--info); color: var(--sur); }
.tone-warning { background: var(--warning); color: var(--sur); }
.tone-danger { background: var(--error); color: var(--sur); }
.tone-success { background: var(--success); color: var(--sur); }
</style>
