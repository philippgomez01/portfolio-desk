<!-- @kit gruppe="intern" zweck="Teil der Datums-Picker: an body teleportierte Popover-Hülle (Ebene, Sheet-Hintergrund, Dialog) mit Übergang; Inhalt über den Slot." -->
<template>
  <Teleport :to="floatingTarget">
    <Transition :name="`${prefix}-pop`">
      <div v-if="open" class="ui-date-popover" :class="[`${prefix}-layer`, { 'is-sheet': sheet }]">
        <div v-if="sheet" :class="`${prefix}-backdrop`" @click="emit('dismiss')" />
        <div
          ref="popEl"
          :class="[uiText('small'), `${prefix}-popover`]"
          role="dialog"
          :aria-label="label"
          :style="sheet ? undefined : popStyle"
          @mousedown.self.prevent
          @keydown.esc.stop.prevent="emit('dismiss')"
        >
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
// Gemeinsame Hülle von UiInputDatePicker (`dp`) und UiInputDateRangePicker (`dr`): Ebene `.<p>-layer` (mobil
// `.is-sheet` mit Hintergrund), Dialog `.<p>-popover` an der Position `popStyle`. Esc und Klick auf den Hintergrund
// melden `dismiss`. Das Popover-Element steht als `popEl` bereit (Klick daneben, Fokus, Position).
import { ref } from 'vue'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { uiText } from '../../../utils/uiTextRoles'

defineProps<{
  /** Klassen-Präfix des Pickers: `dp` (Datum) oder `dr` (Zeitraum). */
  prefix: 'dp' | 'dr'
  open: boolean
  /** Mobil: Bottom-Sheet statt Popover am Feld. */
  sheet: boolean
  /** Position (`left`/`top`/`bottom`) für das Popover am Feld. */
  popStyle: Record<string, string>
  /** Vorlesetext des Dialogs. */
  label: string
}>()

const emit = defineEmits<{ dismiss: [] }>()

const floatingTarget = useFloatingTarget()

const popEl = ref<HTMLElement | null>(null)

defineExpose({ popEl })
</script>

<style scoped>
.dp-layer, .dr-layer { position: fixed; inset: 0; z-index: 9999; pointer-events: none; }
.dp-popover {
  position: fixed;
  width: 308px;
  max-width: calc(100vw - 16px);
  padding: var(--space-m);
  background: var(--sur);
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-m);
  box-shadow: var(--shadow-l);
  color: var(--neu);
  pointer-events: auto;
  user-select: none;
}
.dr-popover {
  position: fixed;
  width: 700px;
  max-width: calc(100vw - 16px);
  padding: var(--space-m);
  background: var(--sur);
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-m);
  box-shadow: var(--shadow-l);
  color: var(--neu);
  pointer-events: auto;
  user-select: none;
  box-sizing: border-box;
}

/* Mobil: Bottom-Sheet über der Leiste */
.dp-layer.is-sheet, .dr-layer.is-sheet { pointer-events: auto; }
.dp-backdrop, .dr-backdrop { position: absolute; inset: 0; background: var(--media-scrim); }
.dp-layer.is-sheet .dp-popover {
  left: 0; right: 0; bottom: 0; top: auto;
  width: 100%; max-width: none;
  border-radius: calc(var(--radius-m) + 8px) calc(var(--radius-m) + 8px) 0 0;
  border-bottom: 0;
  padding-bottom: calc(var(--space-m) + var(--safe-bottom));
  max-height: 92dvh;
  overflow-y: auto;
}
.dr-layer.is-sheet .dr-popover {
  left: 0; right: 0; bottom: 0; top: auto;
  width: 100%; max-width: none;
  border-radius: calc(var(--radius-m) + 8px) calc(var(--radius-m) + 8px) 0 0;
  border-bottom: 0;
  padding-bottom: calc(var(--space-m) + var(--safe-bottom));
  max-height: 92dvh;
  overflow-y: auto;
  transition: transform 160ms ease;
}

/* ── Übergang ─────────────────────────────────────────────────── */
.dp-pop-enter-active, .dp-pop-leave-active,
.dr-pop-enter-active, .dr-pop-leave-active { transition: opacity 120ms ease, transform 120ms ease; }
.dp-pop-enter-from, .dp-pop-leave-to,
.dr-pop-enter-from, .dr-pop-leave-to { opacity: 0; transform: translateY(-4px); }
.dp-layer.is-sheet.dp-pop-enter-from .dp-popover,
.dp-layer.is-sheet.dp-pop-leave-to .dp-popover { transform: translateY(24px); }
.dp-layer.is-sheet .dp-popover { transition: transform 160ms ease; }
</style>
