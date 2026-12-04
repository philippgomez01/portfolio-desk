<!-- @kit gruppe="Overlays / Modal/Dialoge" zweck="Einmaliger Host für useUiConfirm(); AppShell und Dock mounten ihn schon, nur Seiten ohne beide im Layout." statt="Rückfrage auslösen → useUiConfirm(), nicht diese Komponente." beispiel="<UiConfirmHost />" -->
<template>
  <UiConfirmDialog
    v-if="active && current"
    :open="true"
    :title="current.title"
    :message="current.message"
    :confirm-label="current.confirmLabel"
    :cancel-label="current.cancelLabel"
    :tone="current.tone === 'danger' || current.tone === 'error' ? 'danger' : 'default'"
    @confirm="answer(true)"
    @cancel="answer(false)"
  />
</template>

<script setup lang="ts">
// Einmal gemounteter Host für `useUiConfirm()`. jede Shell kann einen mounten;
// nur die zuerst gemountete Instanz rendert (Seiten ohne beides: <UiConfirmHost /> einmal im Layout).
import { useUiConfirm, claimConfirmHost, releaseConfirmHost, isConfirmHost } from '../../composables/useUiConfirm'
import { useUiHostClaim } from '../../composables/useUiHostClaim'

const { current, answer } = useUiConfirm()
const active = useUiHostClaim({ claim: claimConfirmHost, release: releaseConfirmHost, isActive: isConfirmHost }, 'ui-confirm-host')
</script>
