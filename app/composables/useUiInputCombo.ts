// Logik der UiInput-Combobox (type="combobox"): Suchtext, Filter, aktive Zeile + Tastatur (überspringt gesperrte Optionen),
// Einzel-/Mehrfachwahl, Erstellen-Zeile (creatable), Hinweis-Aktion, Bottom-Sheet auf Touch/schmal. Das Dropdown wird nach
// <body> teleportiert und über useAnchoredFloating am Feld gehalten. Darstellung: InputCombobox.vue / InputDropdown.vue.
import { computed, nextTick, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { comboCreateCandidate, comboCreateDefaultHint, comboCreateDefaultLabel } from '../utils/uiComboCreate'
import { uiInputComboLabelOf, uiInputComboLabels, uiInputComboMatch, uiInputComboWithout } from '../utils/uiInputCombo'
import { useAnchoredFloating } from './useAnchoredFloating'
import { useUiFloatingLayer } from './useUiFloatingLayer'
import { useUiSheetMode } from './useUiSheetMode'
import type { SelectOption } from '../components/ui/input/Input.vue'

/** Intern (UiInput): Zustand und Bedienung der Combobox. */
export function useUiInputCombo(o: {
  props: {
    readonly modelValue?: string | number | string[] | null
    readonly options?: SelectOption[]
    readonly multi?: boolean
    readonly placeholder?: string
    readonly disabled?: boolean
    readonly creatable?: boolean
    readonly createLabel?: (query: string) => string
    readonly createValidate?: (query: string) => boolean
    readonly createHint?: string
    readonly createHintAction?: boolean
    readonly mobileSheet?: boolean
    readonly editCurrent?: boolean
  }
  /** Offen-Zustand (gehört UiInput, die Ruhezeile liest ihn mit). */
  open: Ref<boolean>
  isFloating: Readonly<Ref<boolean>>
  /** Das Dropdown-Element (Messung, aktive Zeile in Sicht scrollen). */
  floatingRef: Ref<HTMLElement | null>
  emitValue: (value: unknown, opts?: { immediate?: boolean }) => void
  onSearch: (q: string) => void
  onAction: () => void
  /** Ruhezeile: Fokus rein → Zuklappen abbrechen; Fokus raus → ggf. zuklappen. */
  settleCancel: () => void
  settleBlurred: () => void
}) {
  const { props, open } = o
  const inputRef = ref<HTMLInputElement | null>(null)
  const comboRef = ref<HTMLElement | null>(null)
  const query = ref('')
  const activeIdx = ref(0)

  // Dropdown wird IMMER nach <body> teleportiert (fixed) — so clippt keine Karte/overflow-Box es ab.
  // Position/Flip/max-height: useAnchoredFloating; `filtered` ändert die Höhe → neu berechnen.
  const { style: menuStyle, placement, update: updateMenu } = useAnchoredFloating(comboRef, open, {
    floatingRef: o.floatingRef,
    onHidden: () => { open.value = false; query.value = '' },
  })

  const comboOptions = computed<SelectOption[]>(() => props.options ?? [])
  const labelMap = computed(() => uiInputComboLabels(comboOptions.value))
  const labelOf = (v: string) => uiInputComboLabelOf(labelMap.value, v)

  const currentSingleLabel = computed(() => {
    if (props.multi) return ''
    const v = props.modelValue
    if (v === null || v === undefined || Array.isArray(v)) return ''
    return labelOf(String(v))
  })

  // Kept visible while open too — hiding it on open used to change `.ctrl`'s
  // has-clear padding and combo-affs' button count, so the whole field visibly
  // narrowed the instant the dropdown opened.
  const showClear = computed(() => !props.multi && !!props.modelValue && !props.disabled)

  // Touch/schmal: Combobox öffnet ein Bottom-Sheet (ComboSheet.vue); das Feld selbst ist readonly.
  const sheetEnv = useUiSheetMode()
  const sheetMode = computed(() => sheetEnv.value && props.mobileSheet)
  const displayValue = computed(() => {
    if (open.value && !sheetMode.value) return query.value
    if (props.multi) return ''
    return currentSingleLabel.value
  })

  const comboPlaceholder = computed(() => {
    if (props.multi) return props.placeholder || 'Suchen…'
    if (open.value) return props.placeholder || 'Suchen…'
    return props.placeholder || '— wählen —'
  })

  const selectedSet = computed(
    () => new Set(Array.isArray(props.modelValue) ? props.modelValue.map(String) : []),
  )

  // Floating label (combobox mode) — raised while open, or once something is
  // selected (single value or ≥1 chip); resting (centered, no native
  // placeholder) exactly like the standard-mode empty+unfocused state.
  const comboRaised = computed(() =>
    open.value || !!currentSingleLabel.value || (props.multi && selectedSet.value.size > 0),
  )
  const comboEffectivePlaceholder = computed(() =>
    o.isFloating.value && !comboRaised.value ? undefined : comboPlaceholder.value,
  )

  const availableOptions = computed(() => {
    if (!props.multi) return comboOptions.value
    return comboOptions.value.filter((x) => !selectedSet.value.has(String(x.value)))
  })

  // Event `search`: jede Änderung des Suchtexts (Tippen, Leeren, Schliessen, Sheet). Vorbelegung (editCurrent) zählt nicht.
  watch(query, (q) => { if (!prefilled.value) o.onSearch(q) })

  // editCurrent: Suchtext ist der vorbelegte aktuelle Wert, noch nicht vom Nutzer verändert → Liste ungefiltert.
  const prefilled = ref(false)

  const filtered = computed(() => {
    const q = query.value.trim().toLowerCase()
    const base = availableOptions.value
    if (!q || prefilled.value) return base
    return base.filter((x) => x.remote || uiInputComboMatch(x, q))
  })

  // Erstellen-Zeile (creatable): Index = filtered.length, bei 0 Treffern also automatisch aktiv.
  const createCandidate = computed(() =>
    prefilled.value ? null : comboCreateCandidate(query.value, comboOptions.value, { creatable: props.creatable, validate: props.createValidate }),
  )
  const createLabelText = computed(() =>
    createCandidate.value == null ? '' : (props.createLabel ?? comboCreateDefaultLabel)(createCandidate.value),
  )
  const createHintText = computed(() => {
    if (!props.creatable || createCandidate.value != null) return ''
    if (query.value.trim() && !prefilled.value) return ''
    return props.createHint ?? comboCreateDefaultHint
  })
  function focusForCreate() {
    prefilled.value = false
    query.value = ''
    inputRef.value?.focus()
    inputRef.value?.select()
  }
  const hintActionRow = computed(() => !!props.createHintAction && !!createHintText.value)
  function runHintAction() {
    close()
    o.onAction()
  }
  const rowCount = computed(() => filtered.value.length + (createCandidate.value != null || hintActionRow.value ? 1 : 0))

  watch(filtered, () => { activeIdx.value = rowEnabled(0) ? 0 : Math.max(0, nextEnabled(0, 1)); nextTick(updateMenu) })

  function isSelected(v: string | number): boolean {
    const s = String(v)
    if (props.multi) return selectedSet.value.has(s)
    return props.modelValue != null && String(props.modelValue) === s
  }

  // Sheet: bei multi bleiben gewählte Optionen sichtbar (Häkchen togglen).
  const sheetRows = computed(() => {
    const q = query.value.trim().toLowerCase()
    return q ? comboOptions.value.filter((x) => x.remote || uiInputComboMatch(x, q)) : comboOptions.value
  })
  const sheetSelected = computed<(string | number)[]>(() => {
    const v = props.modelValue
    if (Array.isArray(v)) return v
    return v == null || v === '' ? [] : [v]
  })
  // Tastatur nur bei vielen Optionen oder Freitext (creatable) — sonst reine Tipp-Liste.
  const sheetAutofocus = computed(() => !!props.creatable || comboOptions.value.length > 8)
  function openSheet() {
    if (props.disabled) return
    o.settleCancel()
    query.value = ''
    prefilled.value = false
    open.value = true
  }
  function onClick() {
    if (sheetMode.value && !open.value) openSheet()
  }
  function onSheetQuery(q: string) {
    query.value = q
    prefilled.value = false
  }
  function sheetPick(v: string | number) {
    if (comboOptions.value.find((x) => String(x.value) === String(v))?.disabled) return
    if (!props.multi) return selectValue(v)
    const s = String(v)
    if (selectedSet.value.has(s)) removeValue(s)
    else selectValue(s)
  }

  function onFocus() {
    if (props.disabled || sheetMode.value) return
    o.settleCancel()
    const prefill = !!props.editCurrent && !props.multi ? currentSingleLabel.value : ''
    prefilled.value = !!prefill
    query.value = prefill
    open.value = true
    activeIdx.value = rowEnabled(0) ? 0 : Math.max(0, nextEnabled(0, 1))
    if (prefill) {
      nextTick(() => {
        inputRef.value?.select()
        const i = filtered.value.findIndex((x) => isSelected(x.value))
        if (i >= 0) activeIdx.value = i
      })
    }
  }

  function onInput(ev: Event) {
    prefilled.value = false
    query.value = (ev.target as HTMLInputElement).value
    open.value = true
  }

  function onBlur() {
    if (sheetMode.value) return
    setTimeout(() => {
      open.value = false
      query.value = ''
      prefilled.value = false
    }, 120)
    o.settleBlurred()
  }

  function toggle() {
    if (props.disabled) return
    if (open.value) close()
    else if (sheetMode.value) openSheet()
    else inputRef.value?.focus()
  }

  function close() {
    const wasSheet = sheetMode.value && open.value
    open.value = false
    query.value = ''
    prefilled.value = false
    if (sheetMode.value) {
      // Fokus zurück aufs (readonly) Feld — öffnet nichts, zeigt keine Tastatur.
      nextTick(() => inputRef.value?.focus({ preventScroll: true }))
      if (wasSheet) o.settleBlurred()
    } else inputRef.value?.blur()
  }

  // Overlay-Stapel: das angedockte Dropdown ist eine leichte Ebene (das Bottom-Sheet meldet sich in ComboSheet.vue selbst an).
  // ESC im Feld schliesst lokal wie bisher (Event läuft weiter) und «beansprucht» das ESC nur, wenn etwas offen war —
  // sonst schlösse derselbe Tastendruck am document den Dialog darunter. Fokus ausserhalb: Stapel schliesst.
  const layer = useUiFloatingLayer({ open: () => open.value && !sheetMode.value, onClose: () => { if (open.value) close() } })
  function onEscape(e: KeyboardEvent) {
    if (open.value) layer.claimEscape(e)
    close()
  }

  /** Zeile `i` wählbar? (Optionen: nicht `disabled`; Erstellen-/Hinweis-Zeile: immer) */
  function rowEnabled(i: number): boolean {
    return i >= filtered.value.length || !filtered.value[i]?.disabled
  }
  /** Nächste wählbare Zeile ab `from` in Richtung `dir` (zyklisch); `-1` wenn keine. */
  function nextEnabled(from: number, dir: 1 | -1): number {
    const n = rowCount.value
    for (let k = 1; k <= n; k++) {
      const i = (((from + dir * k) % n) + n) % n
      if (rowEnabled(i)) return i
    }
    return -1
  }

  function moveActive(delta: number) {
    if (!rowCount.value) return
    open.value = true
    const to = nextEnabled(activeIdx.value, delta < 0 ? -1 : 1)
    if (to < 0) return
    activeIdx.value = to
    nextTick(() => {
      // scroll-padding-bottom am ul hält die aktive Zeile über der sticky Erstellen-Zeile
      o.floatingRef.value?.querySelector<HTMLElement>('.combo-option.is-active')?.scrollIntoView({ block: 'nearest' })
    })
  }

  function commitActive() {
    const opt = filtered.value[activeIdx.value]
    if (opt?.disabled) return
    if (opt) selectValue(opt.value)
    else if (createCandidate.value != null) selectValue(createCandidate.value)
    else if (hintActionRow.value) runHintAction()
  }

  function selectValue(v: string | number) {
    const s = String(v)
    if (props.multi) {
      const arr = Array.isArray(props.modelValue) ? [...props.modelValue] : []
      if (!arr.includes(s)) arr.push(s)
      o.emitValue(arr, { immediate: true })
      query.value = ''
      activeIdx.value = 0
      if (!sheetMode.value) inputRef.value?.focus()
    } else {
      o.emitValue(s, { immediate: true })
      close()
    }
  }

  function removeValue(v: string | number) {
    if (!props.multi) return
    o.emitValue(uiInputComboWithout(props.modelValue, v), { immediate: true })
  }

  function clearSingle() {
    if (props.multi) return
    o.emitValue('', { immediate: true })
    inputRef.value?.focus()
  }

  function focusInput() {
    if (props.disabled) return
    inputRef.value?.focus()
  }

  return {
    inputRef, comboRef, query, activeIdx, menuStyle, placement, showClear, sheetMode, displayValue, comboRaised,
    comboEffectivePlaceholder, filtered, createCandidate, createLabelText, createHintText, hintActionRow, isSelected,
    sheetRows, sheetSelected, sheetAutofocus, openSheet, onClick, onSheetQuery, sheetPick, onFocus, onInput, onBlur,
    toggle, close, onEscape, moveActive, commitActive, selectValue, focusForCreate, runHintAction, clearSingle, focusInput,
  }
}
