// Geteilter Zustand der Mobile-Navigation (≤720px, siehe docs/navigation-konzept.md).
// TopBar, Rail und Sidebar sind Geschwister im Tool-Layout, nicht
// verschachtelt — darum Modul-Singleton statt provide/inject. Immer höchstens
// EIN Overlay offen: aufgezogenes Blatt der Bottom-Leiste (`rail`), Kontext-Sheet der
// Sidebar (`context`), TopBar-`⋯`-Menü (`actions`) oder TopBar-Suche (`center`).
// Mutationen nur client-seitig, damit der Server-Singleton nie Zustand
// zwischen Requests trägt.
export type UiMobileOverlay = 'rail' | 'context' | 'actions' | 'center'

const overlay = ref<UiMobileOverlay | null>(null)

export function useUiMobileNav() {
  return {
    overlay: readonly(overlay),
    isOpen: (o: UiMobileOverlay) => overlay.value === o,
    open(o: UiMobileOverlay) { overlay.value = o },
    toggle(o: UiMobileOverlay) { overlay.value = overlay.value === o ? null : o },
    close() { overlay.value = null },
  }
}

// Intern (TopBar/AppRail/Sidebar): schliesst Overlays bei Routenwechsel und
// Escape und sperrt den Seiten-Scroll dahinter (Klasse `ui-mobile-nav-open`,
// Regel in base.css). Mehrfach-Aufruf ist ok — Listener laufen nur einmal.
let lifecycleUsers = 0
let stopScrollLock: (() => void) | null = null
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && overlay.value) overlay.value = null
}

export function useUiMobileNavLifecycle() {
  const route = useRoute()
  watch(() => route.fullPath, () => { overlay.value = null })
  onMounted(() => {
    if (lifecycleUsers++ > 0) return
    window.addEventListener('keydown', onKey)
    stopScrollLock = watch(overlay, (o) => {
      document.documentElement.classList.toggle('ui-mobile-nav-open', !!o)
    }, { immediate: true })
  })
  onBeforeUnmount(() => {
    if (--lifecycleUsers > 0) return
    window.removeEventListener('keydown', onKey)
    stopScrollLock?.()
    stopScrollLock = null
    overlay.value = null
    document.documentElement.classList.remove('ui-mobile-nav-open')
  })
}
