<!-- @kit gruppe="Overlays / Modal/Dialoge" zweck="Bestätigungs-Dialog für destruktive Aktionen (Löschen, Widerrufen) mit Laden-Zustand." statt="Im Code Rückfrage stellen → useUiConfirm() (nutzt diesen Dialog); nie window.confirm; freier Dialog → LayoutModal." beispiel="<UiConfirmDialog v-model:open='open' title='Löschen?' message='Das lässt sich nicht rückgängig machen.' tone='error' @confirm='remove' />" -->
<template>
  <LayoutModal
    :open="open"
    :title="title"
    width="sm"
    :close-on-backdrop="!loading"
    @close="cancel"
  >
    <p class="confirm-message" :class="uiText('body')"><slot>{{ message }}</slot></p>
    <template #footer>
      <UiButton variant="ghost" size="sm" :disabled="loading" @click="cancel">{{ cancelLabel }}</UiButton>
      <UiButton size="sm" :variant="tone === 'danger' || tone === 'error' ? 'danger' : 'primary'" :loading="loading" @click="confirm">{{ confirmLabel }}</UiButton>
    </template>
  </LayoutModal>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Bestätigungs-Dialog für destruktive Aktionen (Löschen/Widerrufen).
// kit-standard: kontrolliert — Tools binden `:open` ohne Listener und schliessen selbst über confirm/cancel — der Dialog darf `open` nie lokal ändern.
const props = withDefaults(defineProps<{
  open: boolean
  title?: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `error` = roter Bestätigen-Knopf (destruktiv), `neutral` = primärer Knopf.
   *  @deprecated `default` — nutze 'neutral'; `danger` — nutze 'error' (wirken gleich). */
  tone?: 'neutral' | 'error' | 'default' | 'danger'
  loading?: boolean
}>(), {
  title: 'Bestätigen',
  confirmLabel: 'Bestätigen',
  cancelLabel: 'Abbrechen',
  tone: 'neutral',
  loading: false,
})

const emit = defineEmits<{
  'update:open': [value: boolean]
  confirm: []
  cancel: []
}>()

function confirm() { emit('confirm') }
function cancel() {
  if (props.loading) return
  emit('cancel')
  emit('update:open', false)
}
</script>

<style scoped>
.confirm-message { white-space: pre-line; color: var(--neu); margin: 0; }
</style>
