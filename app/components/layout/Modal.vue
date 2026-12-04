<!-- @kit gruppe="Overlays / Modal/Dialoge" zweck="Zentrierter Dialog mit Titel, Inhalt und Footer; mobil optional als Bottom-Sheet (sheet)." statt="Seitenleiste → LayoutDrawer; Ja/Nein-Rückfrage → useUiConfirm / UiConfirmDialog; Auswahlliste mobil → UiInputComboSheet; Zeilen-Schnellansicht → UiListQuickSheet." beispiel="<LayoutModal v-model:open='open' title='Eintrag bearbeiten' width='md'> Inhalt <template #footer><UiButton @click='save'>Speichern</UiButton></template> </LayoutModal>" -->
<template>
  <Teleport :to="floatingTarget" :disabled="previewInline">
    <Transition name="modal">
      <div v-if="open" class="ui-layout-modal scrim" :class="{ 'is-sheet': sheet }" :style="layerStyle" @click.self="onBackdrop">
        <UiCard
          class="dialog"
          :class="[`w-${widthKey}`, `ui-layout-modal__dialog--${widthKey}`, { 'is-dragging': dragging }]"
          :style="dragY ? { transform: `translateY(${dragY}px)` } : undefined"
          role="dialog"
          aria-modal="true"
        >
          <div
            v-if="sheet"
            class="sheet-grip"
            @pointerdown="onGripDown"
            @pointermove="onGripMove"
            @pointerup="onGripUp"
            @pointercancel="onGripUp"
          ><span class="sheet-grip-bar" /></div>
          <div
            class="dialog-head"
            :class="{ 'sheet-draggable': sheet }"
            @pointerdown="onHeadDown"
            @pointermove="onGripMove"
            @pointerup="onGripUp"
            @pointercancel="onGripUp"
          >
            <slot name="header">
              <div v-if="title" class="card-title" :class="uiText('title-dialog')">{{ title }}</div>
              <span v-else />
              <UiIconButton icon="x" size="sm" title="Schliessen" @click="close" />
            </slot>
          </div>
          <div class="dialog-body">
            <slot />
          </div>
          <div v-if="$slots.footer" class="dialog-foot">
            <slot name="footer" />
          </div>
        </UiCard>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { useFloatingTarget } from '../../composables/useFloatingTarget'
import { useUiModalLayer } from '../../composables/useUiModalLayer'
import { uiText } from '../../utils/uiTextRoles'
const floatingTarget = useFloatingTarget()

// kit-standard: kontrolliert — Tools binden `:open` auch ohne Listener (Schliessen per `@close`, z. B. Rückfrage bei ungespeicherten Änderungen) — der Dialog darf sich nie selbst schliessen.
const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  /** Breite des Dialogs (Vertrags-Wortschatz); Default `md`. */
  size?: 'sm' | 'md' | 'lg'
  /** @deprecated nutze `size`. */
  width?: 'sm' | 'md' | 'lg'
  closeOnBackdrop?: boolean
  /** Mobil (≤720px) als Bottom-Sheet; Desktop unverändert zentriert. */
  sheet?: boolean
}>(), {
  sheet: false,
  closeOnBackdrop: true,
})

const widthKey = computed(() => props.size ?? props.width ?? 'md')

// In the /components preview gallery: render inline (no teleport, no body lock).
const previewInline = inject('previewInline', false)

const emit = defineEmits<{
  'update:open': [value: boolean]
  close: []
}>()

function close() {
  emit('update:open', false)
  emit('close')
}
// ESC, Hintergrund-Klick, Scroll-Sperre, Stapel-Reihenfolge: gemeinsames Grundgerüst mit LayoutDrawer.
const { onBackdrop, layerStyle } = useUiModalLayer({
  open: () => props.open,
  onClose: close,
  closeOnBackdrop: () => props.closeOnBackdrop,
  disabled: previewInline,
})

// ── Sheet: Wischen nach unten am Griff/Kopf schliesst ──
const dragY = ref(0)
const dragging = ref(false)
let startY = 0
let lastY = 0
let lastT = 0
let velocity = 0 // px/ms
let activeId: number | null = null

function isMobileSheet() {
  return props.sheet && typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches
}
function onHeadDown(e: PointerEvent) {
  // Knöpfe im Kopf (Schliessen etc.) nicht als Wischstart werten
  if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return
  onGripDown(e)
}
function onGripDown(e: PointerEvent) {
  if (!isMobileSheet()) return
  activeId = e.pointerId
  startY = lastY = e.clientY
  lastT = e.timeStamp
  velocity = 0
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
}
function onGripMove(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== activeId) return
  const dt = e.timeStamp - lastT
  if (dt > 0) velocity = (e.clientY - lastY) / dt
  lastY = e.clientY
  lastT = e.timeStamp
  dragY.value = Math.max(0, e.clientY - startY)
}
function onGripUp(e: PointerEvent) {
  if (!dragging.value || e.pointerId !== activeId) return
  dragging.value = false
  activeId = null
  const shouldClose = dragY.value > 80 || (dragY.value > 20 && velocity > 0.5)
  dragY.value = 0
  if (shouldClose) close()
}
</script>

<style scoped>
.scrim {
  position: fixed; inset: 0;
  background: var(--media-scrim);
  z-index: var(--z-modal, 2100);
  display: grid; place-items: center;
  padding: var(--space-l);
}
.dialog {
  width: 100%;
  max-height: min(80vh, calc(100vh - 48px));
  overflow: hidden;
  padding: var(--space-l);
  display: flex;
  flex-direction: column;
  gap: 14px; /* 14px has no token */
}
.w-sm { max-width: 360px; }
.w-md { max-width: 480px; }
.w-lg { max-width: 720px; }

.dialog-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px; /* 10px has no token */
  flex-shrink: 0;
}
.card-title {
  font-family: var(--font-heading);
  color: var(--neu);
}
.icon-btn {
  width: 28px; height: 28px;
  border-radius: var(--radius-s);
  background: transparent;
  border: 1px solid var(--neu-25);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer; color: var(--neu);
}
.icon-btn:hover { color: var(--neu); }

.dialog-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-s);
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /* Puffer: angehobene Floating-Labels (halb über dem Feld) und Fokus-Ringe
     werden vom Scroll-Container sonst abgeschnitten. */
  padding: 10px var(--space-xs) var(--space-xxs);
  margin: -10px calc(-1 * var(--space-xs)) -4px;
  /* Seitlich = Überstand von UiFieldRows in der Card (-spacing-sm): sonst Quer-Scrollen. */
  overflow-x: hidden;
}
.dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px solid var(--neu-25);
  flex-shrink: 0;
}

.modal-enter-active, .modal-leave-active { transition: opacity 150ms ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }

.sheet-grip { display: none; }

/* Bottom-Sheet (nur mit Prop `sheet`, nur ≤720px) */
@media (max-width: 720px) {
  .scrim.is-sheet { place-items: end stretch; padding: 0; }
  .is-sheet .dialog {
    max-width: none;
    width: 100%;
    max-height: 85dvh;
    border-radius: var(--radius-l) var(--radius-l) 0 0;
    padding-bottom: 0;
    transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
    touch-action: pan-x;
  }
  .is-sheet .dialog.is-dragging { transition: none; }
  .is-sheet .sheet-grip {
    display: flex; justify-content: center;
    padding: var(--space-xxs) 0 var(--spacing-xs);
    margin-top: calc(var(--space-xs) * -1);
    touch-action: none; cursor: grab; flex-shrink: 0;
  }
  .sheet-grip-bar {
    width: 36px; height: 4px; border-radius: 2px;
    background: var(--fill-muted);
  }
  .is-sheet .sheet-draggable { touch-action: none; }
  .is-sheet .dialog-body { touch-action: pan-y; }
  .is-sheet .dialog-foot {
    padding-bottom: calc(var(--space-l) + var(--safe-bottom));
  }
  .is-sheet .dialog-body:last-child { padding-bottom: calc(var(--space-l) + var(--safe-bottom)); }
  .modal-enter-active.is-sheet .dialog, .modal-leave-active.is-sheet .dialog {
    transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .modal-enter-from.is-sheet .dialog, .modal-leave-to.is-sheet .dialog { transform: translateY(100%); }
  .modal-enter-active.is-sheet, .modal-leave-active.is-sheet { transition-duration: 240ms; }
}
@media (prefers-reduced-motion: reduce) {
  .is-sheet .dialog, .modal-enter-active.is-sheet .dialog, .modal-leave-active.is-sheet .dialog { transition: none; }
  .modal-enter-from.is-sheet .dialog, .modal-leave-to.is-sheet .dialog { transform: none; }
}
</style>
