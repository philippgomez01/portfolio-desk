<!-- @kit gruppe="Anzeige / Badges/Status" zweck="Farbiger Status-Punkt (ok/warn/down, Ton oder freie Farbe), optional pulsierend oder mit Ring auf einem Avatar/Icon." statt="Status mit Text → UiPill dot; Zähler → UiCountBadge" beispiel="<UiStatusDot tone='success' ring :size='10' />" -->
<template>
  <span class="ui-status-dot dot" :class="classes" :style="style" aria-hidden="true" />
</template>

<script setup lang="ts">
// Status-Punkt für Verbindungen/Services/Präsenz: ok=grün, warn=gelb, down=rot, muted=neutral.
// `tone` (Kit-Wortschatz) gewinnt vor `status`, `color` (freie Farbe, z. B. Projektfarbe) vor beidem.
// Position (z. B. unten rechts auf einem Avatar) setzt der Aufrufer per eigener Klasse am Punkt.
// Feinjustage per CSS-Variable am Punkt: --ui-status-dot-ring (Ringbreite, 2px), --ui-status-dot-ring-color (var(--sur)),
// --ui-status-dot-pulse (Dauer, 2s), --ui-status-dot-pulse-min (tiefste Deckkraft, .45).
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** Alter Status-Wortschatz: ok=grün, warn=gelb, down=rot, muted=neutral. */
  status?: 'ok' | 'warn' | 'down' | 'muted'
  /** Farbe im Kit-Wortschatz; gewinnt vor `status`, wenn gesetzt. */
  tone?: 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'error'
  /** Freie Farbe (CSS-Wert, z. B. `var(--pri)` oder Projektfarbe); gewinnt vor `tone`/`status`. */
  color?: string
  /** Weiche Puls-Animation (z.B. „live") */
  pulse?: boolean
  /** Durchmesser in px (inkl. Ring). */
  size?: number
  /** Ring in Flächenfarbe um den Punkt (Punkt auf Avatar/Icon). */
  ring?: boolean
}>(), {
  status: 'muted',
  size: 8,
})

const classes = computed(() => [
  props.tone ? `ui-status-dot--${props.tone}` : `dot-${props.status}`,
  { pulse: props.pulse, 'is-ring': props.ring },
])

// Reaktiv: ändert ein Tool `size`/`color` später, folgt der Punkt.
const style = computed(() => {
  const px = `${props.size}px`
  return props.color ? { width: px, height: px, background: props.color } : { width: px, height: px }
})
</script>

<style scoped>
.dot {
  display: inline-block;
  flex-shrink: 0;
  box-sizing: border-box;
  border-radius: 50%;
  background: var(--neu);
}
.dot-ok   { background: var(--success); }
.dot-warn { background: var(--warning); }
.dot-down { background: var(--error); }
.ui-status-dot--neutral { background: var(--neu); }
.ui-status-dot--primary { background: var(--pri); }
.ui-status-dot--info { background: var(--info); }
.ui-status-dot--success { background: var(--success); }
.ui-status-dot--warning { background: var(--warning); }
.ui-status-dot--error { background: var(--error); }
.ui-status-dot.is-ring { border: var(--ui-status-dot-ring, 2px) solid var(--ui-status-dot-ring-color, var(--sur)); }
.dot.pulse { animation: ui-dot-pulse var(--ui-status-dot-pulse, 2s) ease-in-out infinite; }
@keyframes ui-dot-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: var(--ui-status-dot-pulse-min, 0.45); }
}
@media (prefers-reduced-motion: reduce) {
  .dot.pulse { animation: none; }
}
</style>
