// Freitext-Autocomplete von UiInput (`suggestions`, nur type text/search): Dropdown-Zustand (offen, aktive Zeile, Tastatur)
// über utils/uiSuggest.ts, Position am Feld über useAnchoredFloating; auf Touch/schmal stattdessen ein Bottom-Sheet
// (Feld readonly, Tippen öffnet das Sheet). Auswahl → `onSelect` (UiInput emittiert `suggest-select`, setzt keinen Wert).
import { computed, nextTick, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { suggestInitial, suggestReduce, suggestVisible, type SuggestAction } from '../utils/uiSuggest'
import { useAnchoredFloating } from './useAnchoredFloating'
import { useUiFloatingLayer } from './useUiFloatingLayer'
import { useUiSheetMode } from './useUiSheetMode'
import type { SuggestOption } from '../components/ui/input/Input.vue'

/** Intern (UiInput): Zustand des Freitext-Autocompletes (Dropdown bzw. Mobile-Sheet). */
export function useUiInputSuggest(o: {
  props: { readonly type: string; readonly suggestions?: SuggestOption[]; readonly suggestLoading?: boolean; readonly disabled?: boolean; readonly mobileSheet?: boolean }
  /** E-Mail-Präfixmodus aktiv → kein Autocomplete. */
  emailPrefixActive: Readonly<Ref<boolean>>
  fieldId: Readonly<Ref<string>>
  /** Das Dropdown-Element (für Messung/Klick-Erkennung). */
  floatingRef: Ref<HTMLElement | null>
  /** Eingabefeld, das nach Auswahl/Schliessen den Fokus zurückbekommt. */
  ctrl: () => HTMLInputElement | null
  onSelect: (opt: SuggestOption) => void
}) {
  const { props } = o
  const anchorRef = ref<HTMLElement | null>(null)
  const state = ref(suggestInitial())
  const enabled = computed(() =>
    !!props.suggestions && (props.type === 'text' || props.type === 'search') && !o.emailPrefixActive.value,
  )
  const ctx = () => ({ count: props.suggestions?.length ?? 0, loading: props.suggestLoading })
  const open = computed(() =>
    enabled.value && !props.disabled && suggestVisible(state.value, ctx()),
  )
  const listId = computed(() => `${o.fieldId.value}-sug`)
  const { style: menuStyle, placement, update: updateMenu } = useAnchoredFloating(anchorRef, open, {
    floatingRef: o.floatingRef,
    onHidden: () => act({ type: 'blur' }),
  })

  function act(a: SuggestAction) {
    const r = suggestReduce(state.value, a, ctx())
    state.value = r.state
    if (r.select != null) {
      const opt = props.suggestions?.[r.select]
      if (opt) o.onSelect(opt)
    }
    return r
  }
  // Mobile-Sheet für Autocomplete: Feld ist readonly (keine Tastatur im Formular), Tippen öffnet das Sheet.
  const sheetEnv = useUiSheetMode()
  const sheetMode = computed(() => sheetEnv.value && props.mobileSheet && enabled.value)
  const sheetOpen = ref(false)
  const sheetRows = computed(() => (props.suggestions ?? []).map((s, i) => ({ ...s, value: `${s.value}\u0000${i}` })))
  function onClick() {
    if (sheetMode.value && !props.disabled) sheetOpen.value = true
  }
  function closeSheet() {
    sheetOpen.value = false
    nextTick(() => o.ctrl()?.focus({ preventScroll: true }))
  }
  function sheetPick(v: string | number) {
    const i = Number(String(v).split('\u0000').pop())
    const opt = props.suggestions?.[i]
    if (opt) o.onSelect(opt)
    closeSheet()
  }
  function pick(i: number) {
    act({ type: 'pick', index: i })
    o.ctrl()?.focus()
  }
  // Overlay-Stapel: Dropdown als leichte Ebene. ESC im Feld schliesst schon heute lokal mit stopPropagation (UiInput);
  // der Stapel ist nur Rückfall (offen ist es ohnehin nur bei Fokus im Feld). Das Sheet meldet sich in ComboSheet.vue an.
  useUiFloatingLayer({ open: () => open.value && !sheetMode.value, onClose: () => { if (open.value) act({ type: 'key', key: 'Escape' }) } })
  watch(() => props.suggestions, () => {
    act({ type: 'suggestions' })
    nextTick(updateMenu)
  })
  watch(() => props.suggestLoading, () => nextTick(updateMenu))

  return { anchorRef, state, enabled, open, listId, menuStyle, placement, act, sheetMode, sheetOpen, sheetRows, onClick, closeSheet, sheetPick, pick }
}
