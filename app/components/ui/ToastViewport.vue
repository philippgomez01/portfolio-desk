<!-- @kit gruppe="intern" zweck="Anzeige-Fläche der Toasts; hängt in AppShell und Dock, nie selbst einbinden." -->
<template>
  <Teleport v-if="active" to="body">
    <div class="ui-toast-viewport toast-viewport" aria-live="polite">
      <UiIconButton
        v-if="toasts.length"
        icon="pin"
        :tone="pinned ? 'primary' : 'default'"
        :title="pinned ? txt.pinned : txt.pin"
        class="toast-pin toast-pin-top"
        :class="{ 'toast-pin-active': pinned }"
        @click="togglePinned"
      />
      <div class="toast-stack">
        <TransitionGroup name="ui-toast">
          <div v-for="t in toasts" :key="t.id" class="toast" :class="[uiText('small'), `toast-${t.tone}`]" role="status">
            <span class="toast-msg">{{ t.message }}</span>
            <button v-if="t.secondaryAction" class="toast-action toast-action-secondary" :class="uiText('meta-strong')" type="button" @click="t.secondaryAction.onClick(); dismiss(t.id)"><UiIcon name="arrow-left" :size="12" />{{ t.secondaryAction.label }}</button>
            <button v-if="t.action" class="toast-action" :class="uiText('meta-strong')" type="button" @click="t.action.onClick(); dismiss(t.id)">{{ t.action.label }}</button>
            <button class="toast-x" type="button" :aria-label="txt.close" @click="dismiss(t.id)">
              <UiIcon name="x" :size="12" />
            </button>
            <span
              v-if="t.timeout > 0"
              class="toast-bar"
              :class="{ 'toast-bar-paused': pinned }"
              :style="{ animationDuration: `${t.timeout}ms` }"
              aria-hidden="true"
              @animationend="dismiss(t.id)"
            />
          </div>
        </TransitionGroup>
      </div>
      <UiIconButton
        v-if="toasts.length"
        icon="pin"
        :tone="pinned ? 'primary' : 'default'"
        :title="pinned ? txt.pinned : txt.pin"
        class="toast-pin toast-pin-bottom"
        :class="{ 'toast-pin-active': pinned }"
        @click="togglePinned"
      />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
// Wird von der App-Shell gemountet — nur die zuerst gemountete
// Instanz rendert. Seiten ohne beides: einmal im Layout. Toasts kommen aus useUiToast().push(...).
// Die Laufzeit steuert der Fortschrittsbalken (CSS-Animation, Ende = schliessen);
// Hover und «Anheften» pausieren ihn.
import { computed, inject } from 'vue'
import { claimToastHost, releaseToastHost, isToastHost } from '../../composables/useUiToast'
import { useUiHostClaim } from '../../composables/useUiHostClaim'
import { uiText } from '../../utils/uiTextRoles'
// Texte: Prop `texts` oder `provide('ui-toast-texts', {...})` (z. B. mehrsprachige öffentliche Seiten); Default Deutsch.
const props = defineProps<{ texts?: { pin?: string; pinned?: string; close?: string } }>()
const injected = inject<{ pin?: string; pinned?: string; close?: string } | null>('ui-toast-texts', null)
const txt = computed(() => ({
  pin: 'Anheften — Karten bleiben stehen, bis du sie wieder löst',
  pinned: 'Angeheftet — Karten bleiben stehen, bis losgelassen',
  close: 'Schliessen',
  ...(injected || {}), ...(props.texts || {}),
}))
const { toasts, dismiss, pinned, togglePinned } = useUiToast()
const active = useUiHostClaim({ claim: claimToastHost, release: releaseToastHost, isActive: isToastHost }, 'ui-toast-host')
</script>

<style scoped>
.toast-viewport {
  position: fixed;
  bottom: calc(18px + var(--safe-bottom));
  right: 18px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-xs);
  pointer-events: none;
  max-height: calc(100vh - 96px);
}
.toast-stack {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  overflow-y: auto;
  min-height: 0;
  pointer-events: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--neu-25) transparent;
}
.toast-pin {
  flex-shrink: 0;
  pointer-events: auto;
}
.toast-pin-active,
.toast-pin-active:hover {
  background: var(--pri);
  color: var(--sur);
}
.toast {
  position: relative;
  flex-shrink: 0; /* natürliche Höhe behalten — der Stack scrollt, statt Karten zu stauchen */
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--space-s) var(--space-m);
  border-radius: var(--radius-m);
  border: 1px solid var(--neu-25);
  background: var(--sur);
  color: var(--neu);
  box-shadow: var(--shadow-m);
  pointer-events: auto;
  max-width: 380px;
}
.toast-bar {
  position: absolute; left: 0; bottom: 0; height: 3px; width: 100%;
  background: currentColor; opacity: 0.35; transform-origin: left;
  animation: ui-toast-countdown linear forwards;
}
.toast:hover .toast-bar, .toast:focus-within .toast-bar, .toast-bar-paused { animation-play-state: paused; }
@keyframes ui-toast-countdown { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.toast-success { border-color: var(--success-25); background: var(--success-25); color: var(--success); }
.toast-warning { border-color: var(--warning-25); background: var(--warning-25); color: var(--warning); }
.toast-danger  { border-color: var(--error-25);  background: var(--error-25);  color: var(--error); }
.toast-msg { min-width: 0; white-space: pre-line; overflow-wrap: anywhere; }
.toast-x {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: var(--radius-s);
  color: currentColor;
  opacity: 0.7;
}
.toast-x:hover { opacity: 1; }
.toast-x:active { transform: scale(.92); }
.toast-action {
  flex-shrink: 0; margin-left: auto; padding: 2px var(--spacing-xs);
  border: 1px solid currentColor; border-radius: var(--radius-s);
  background: none; color: inherit;
  cursor: pointer; transition: background-color var(--transition), transform var(--transition);
}
.toast-action-secondary { display: inline-flex; align-items: center; gap: var(--space-xxs); }
.toast-action-secondary + .toast-action { margin-left: 0; }
.toast-action:hover { background: color-mix(in srgb, currentColor 25%, transparent); }
.toast-action:active { transform: scale(.96); }
.toast-action:focus-visible { outline: none; box-shadow: var(--focus-ring); }
/* Mobil: Toasts kommen von oben, volle Breite, überlappen die TopBar/den Inhalt. */
@media (max-width: 720px) {
  .toast-viewport {
    top: calc(8px + var(--safe-top));
    bottom: auto; left: 8px; right: 8px;
    align-items: stretch;
    max-height: calc(100dvh - 16px - var(--safe-top) - var(--safe-bottom, 0px));
  }
  .toast-stack { flex-direction: column; }
  .toast { max-width: none; }
  .toast-pin-bottom { display: none; }
  .ui-toast-enter-from, .ui-toast-leave-to { transform: translateY(-12px); }
}
.ui-toast-enter-active, .ui-toast-leave-active { transition: opacity var(--dur-m) var(--ease), transform var(--dur-m) var(--ease); }
.ui-toast-enter-from, .ui-toast-leave-to { opacity: 0; transform: translateY(8px); }
</style>
