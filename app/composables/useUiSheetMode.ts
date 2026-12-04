// Touch-/schmale Geräte → Auswahllisten (Combobox, Autocomplete) öffnen als Bottom-Sheet statt als
// angedocktes Dropdown. Grenze = Mobile-Block in ui/input/Input.vue (≤720px) ODER Touch als Primär-Zeiger.
// SSR-/Hydration-sicher: erst nach dem Mount wahr.
export const UI_SHEET_MEDIA = '(pointer: coarse), (max-width: 720px)'

export function useUiSheetMode() {
  const isSheet = ref(false)
  let mql: MediaQueryList | null = null
  const sync = () => { isSheet.value = !!mql?.matches }
  onMounted(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    mql = window.matchMedia(UI_SHEET_MEDIA)
    sync()
    mql.addEventListener?.('change', sync)
  })
  onBeforeUnmount(() => { mql?.removeEventListener?.('change', sync); mql = null })
  return isSheet
}
