import { computed, onBeforeUnmount } from 'vue'
import type { ComputedRef } from 'vue'
import type { UiHostRegistry } from '../utils/uiHostRegistry'

/**
 * Host-Komponente meldet sich bei ihrer Liste an (beim Setup) und ab (beim Unmount); liefert, ob sie rendern soll.
 * Muster «erster gemounteter Host gewinnt» (utils/uiHostRegistry.ts) — für UiConfirmHost, UiToastViewport, UiImageViewerHost.
 * @example const active = useUiHostClaim({ claim: claimConfirmHost, release: releaseConfirmHost, isActive: isConfirmHost }, 'ui-confirm-host')
 */
export function useUiHostClaim(registry: Pick<UiHostRegistry, 'claim' | 'release' | 'isActive'>, label = 'ui-host'): ComputedRef<boolean> {
  const id = Symbol(label)
  registry.claim(id)
  const active = computed(() => registry.isActive(id))
  onBeforeUnmount(() => registry.release(id))
  return active
}
