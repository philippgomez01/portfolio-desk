// ui-kit util — «Erster gemounteter Host gewinnt»: mehrere Shells können je einen Host mounten (Bestätigen, Toasts,
// Lightbox); nur der zuerst angemeldete rendert. Beim Abmelden des aktiven übernimmt der nächste (Routenwechsel: der neue
// Host meldet sich an, bevor der alte abmeldet). Genutzt von useUiConfirm, useUiToast; Komponenten-Seite: useUiHostClaim().
import { ref } from 'vue'

export interface UiHostRegistry {
  /** Host anmelden (doppelt = einmal). */
  claim: (id: symbol) => void
  /** Host abmelden. */
  release: (id: symbol) => void
  /** Ist dieser Host der aktive (zuerst angemeldete)? Reaktiv. */
  isActive: (id: symbol) => boolean
  /** Ist überhaupt ein Host angemeldet? Reaktiv (z. B. Rückfall auf `window.confirm`). */
  hasAny: () => boolean
}

/** Neue, reaktive Host-Liste. */
export function createUiHostRegistry(): UiHostRegistry {
  const hosts = ref<symbol[]>([])
  return {
    claim(id) { if (!hosts.value.includes(id)) hosts.value = [...hosts.value, id] },
    release(id) { hosts.value = hosts.value.filter((h) => h !== id) },
    isActive(id) { return hosts.value[0] === id },
    hasAny() { return hosts.value.length > 0 },
  }
}
