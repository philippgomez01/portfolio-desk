import { inject, provide, computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'

type Target = HTMLElement | string | null | undefined
const KEY = Symbol('ui-floating-target')

/**
 * Teleport-Ziel für Popover/Dropdowns/Menüs/Modals. Standard `'body'`. Panels, die ausserhalb von <body> liegen
 * (Dock-Seitenpanel/Chat im Host `.bdock-outside` unter <html>), stellen per `provideFloatingTarget` ihren Host bereit:
 * Im Seitenmodus ist <body> `position: fixed` + `overflow: hidden` + `contain: layout` und schneidet alles ab, was
 * per `position: fixed` rechts davon liegt. Nutzung: `<Teleport :to="floatingTarget">`.
 */
export function provideFloatingTarget(target: Ref<Target> | ComputedRef<Target>) {
  provide(KEY, target)
}

export function useFloatingTarget(): ComputedRef<HTMLElement | string> {
  const t = inject<Ref<Target> | null>(KEY, null)
  return computed(() => t?.value || 'body')
}
