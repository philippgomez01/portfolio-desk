// Ruhezeile (`settle`) von UiInput: WANN das Feld als kompakte Label+Wert-Zeile zugeklappt ist. Startet zu, wenn ein Wert
// da ist; klappt nach dem Verlassen wieder zu — wartet dabei kurz, ob ein Speichern (extern `saving` oder eigenes Autosave)
// anläuft, damit der Haken noch zu sehen ist. Was die Zeile anzeigt, macht InputSettleRow (utils/uiInputSettle.ts).
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'

/** Intern (UiInput): Zuklapp-Zustand der Ruhezeile mit Gnadenfrist und Warten aufs Speichern. */
export function useUiInputSettle(o: {
  props: { readonly type: string; readonly settle?: boolean; readonly settleEmpty?: boolean; readonly disabled?: boolean }
  hasValue: Readonly<Ref<boolean>>
  /** Standard-Control fokussiert bzw. Combobox offen → ein spät ankommender Wert klappt nicht zu. */
  focused: Readonly<Ref<boolean>>
  comboOpen: Readonly<Ref<boolean>>
  saving: Readonly<Ref<boolean>>
  /** Natives Control, das nach dem Aufklappen den Fokus bekommt. */
  activeEl: () => HTMLElement | null | undefined
}) {
  const { props, hasValue } = o
  const collapsed = ref(props.type !== 'list' && props.settle && (hasValue.value || props.settleEmpty))

  // Many callers seed `modelValue` from a reactive object that starts empty and
  // is populated asynchronously (e.g. a client-profile fetch) — this input
  // mounts, sees nothing yet, and the one-shot `collapsed` init above never
  // gets a second look. Promote to collapsed the moment a value actually
  // lands, but only if nobody's mid-edit (an initially-empty field the user is
  // actively typing into must NOT snap shut under them).
  watch(hasValue, (has, had) => {
    if (!props.settle || collapsed.value || has === had || !has) return
    if (o.focused.value || o.comboOpen.value) return
    collapsed.value = true
  })

  let collapseGraceTimer: ReturnType<typeof setTimeout> | null = null
  let stopCollapseWatch: (() => void) | null = null

  /** Fokus zurück im Feld: geplantes Zuklappen abbrechen. */
  function cancel() {
    if (collapseGraceTimer) { clearTimeout(collapseGraceTimer); collapseGraceTimer = null }
    if (stopCollapseWatch) { stopCollapseWatch(); stopCollapseWatch = null }
  }

  // The collapse waits a beat for a parent-driven save (external `saving`/`saved`
  // props, OR this input's own `autosave`) to actually START — blur fires before a
  // debounced parent save typically begins, so collapsing on the synchronous blur
  // event would skip the checkmark. If nothing starts saving within the grace window
  // (plain v-model, no save concept, or the value didn't change), it just
  // collapses right away.
  function blurred() {
    if (!props.settle) return
    cancel()
    collapseGraceTimer = setTimeout(() => {
      collapseGraceTimer = null
      // Empty field stays expanded unless the call site asked for a collapsed
      // empty state (`settleEmpty`) — otherwise there'd be nothing to show.
      if (!hasValue.value && !props.settleEmpty) return
      if (o.saving.value) {
        stopCollapseWatch = watch(o.saving, (isSaving) => {
          if (isSaving) return
          cancel()
          setTimeout(() => { collapsed.value = true }, 500) // let the checkmark be seen
        })
      } else {
        collapsed.value = true
      }
    }, 300)
  }

  function expand() {
    if (props.disabled) return
    cancel()
    collapsed.value = false
    // Sofort fokussieren: nach dem nächsten DOM-Patch steht der echte Control da.
    nextTick(onSettleTransitionEnter)
  }

  // Nie bei Initial-Mount: ein Feld, das nur leer startet, klaut den Fokus nicht.
  function onSettleTransitionEnter() {
    if (!props.settle || collapsed.value) return
    const el = o.activeEl()
    // Rahmen blendet ein (CSS-Animation auf .settle-opened), Inhalt springt nicht.
    const host = (el as HTMLElement | null | undefined)?.closest?.('.field')
    if (host) {
      host.classList.add('settle-opened')
      setTimeout(() => host.classList.remove('settle-opened'), 200)
    }
    el?.focus()
    // Cursor at the end of the existing value — like clicking into a filled
    // field normally would — not a full select-all. `setSelectionRange` throws
    // on input types that don't support text selection (number/email/color/…).
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      try {
        const end = el.value.length
        el.setSelectionRange?.(end, end)
      } catch { /* selection API unsupported for this input type — fine, just leave the caret wherever focus put it */ }
    }
  }

  // Der Kalender hat kein Blur — er schliesst nach der Wahl. Das ist der
  // natürliche Moment zum Zuklappen; ohne diesen Griff bliebe ein settle-Datum
  // nach dem ersten Öffnen für immer aufgeklappt.
  function datePicked(value: string | null) {
    // Mit Uhrzeit bleibt der Kalender nach der Tageswahl offen — nicht mitten in der Eingabe zuklappen.
    if (!props.settle || props.type === 'datetime-local' || props.type === 'time') return
    if (value == null && !props.settleEmpty) return
    collapsed.value = true
  }

  onBeforeUnmount(cancel)

  return { collapsed, cancel, blurred, expand, datePicked }
}
