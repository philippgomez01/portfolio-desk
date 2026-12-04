// Wert-Ausgang von UiInput: `emitValue()` ist die einzige Stelle, über die ein neuer Wert das Feld verlässt — sie emittiert
// immer `update:modelValue`, bei diskreten Übernahmen (Auswahl, Datum, Farbe …, `immediate`) sofort auch `change`, und plant
// das Autosave (opt-in je Feld: `autosave-key` + `:autosave="fn"`). Entprellt beim Tippen (Default 600 ms), sofort bei
// `immediate`. Der Status (Spinner/Haken/Warnung) folgt dem eigenen Autosave ODER den externen Props `saving`/`saved`.
import { computed, ref } from 'vue'

export interface UiInputValueEmit {
  (e: 'update:modelValue', value: unknown): void
  (e: 'change', value: unknown): void
  (e: 'autosave-error', key: string, error: unknown): void
}

/** Intern (UiInput): Wert-Ausgang mit Autosave und Speicher-Status. */
export function useUiInputValue(
  props: {
    readonly autosave?: (key: string, value: unknown) => Promise<void>
    readonly autosaveKey?: string
    readonly autosaveDelay?: number
    readonly saving?: boolean
    readonly saved?: boolean
  },
  emit: UiInputValueEmit,
) {
  const autosaveStatus = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const autosaveError = computed(() => autosaveStatus.value === 'error')
  let autosaveTimer: ReturnType<typeof setTimeout> | null = null

  let lastEmitted: unknown
  function emitValue(value: unknown, opts?: { immediate?: boolean }) {
    lastEmitted = value
    emit('update:modelValue', value)
    // Diskrete Übernahmen (Auswahl, Datum, Farbe …) sind sofort ein `change`; Tipp-Eingaben melden es erst beim Verlassen (emitChange).
    if (opts?.immediate) emit('change', value)
    scheduleAutosave(value, !!opts?.immediate)
  }
  /** Natives `change` der Eingabe (Blur/Enter nach Änderung) → Kit-Event `change` mit dem übernommenen Wert. */
  function emitChange(fallback: unknown) {
    emit('change', lastEmitted !== undefined ? lastEmitted : fallback)
  }

  function scheduleAutosave(value: unknown, immediate: boolean) {
    if (!props.autosave || !props.autosaveKey) return
    if (autosaveTimer) clearTimeout(autosaveTimer)
    const delay = immediate ? 0 : (props.autosaveDelay ?? 600)
    if (delay <= 0) { runAutosave(value); return }
    autosaveTimer = setTimeout(() => runAutosave(value), delay)
  }

  async function runAutosave(value: unknown) {
    const key = props.autosaveKey
    if (!props.autosave || !key) return
    autosaveStatus.value = 'saving'
    try {
      await props.autosave(key, value)
      autosaveStatus.value = 'saved'
      setTimeout(() => { if (autosaveStatus.value === 'saved') autosaveStatus.value = 'idle' }, 1500)
    } catch (e) {
      autosaveStatus.value = 'error'
      emit('autosave-error', key, e)
      setTimeout(() => { if (autosaveStatus.value === 'error') autosaveStatus.value = 'idle' }, 3000)
    }
  }

  // Parent-controlled saving/saved (existing external contract) OR this input's
  // own autosave in flight — either drives the same status indicator.
  const effectiveSaving = computed(() => !!props.saving || autosaveStatus.value === 'saving')
  const effectiveSaved = computed(() => !!props.saved || autosaveStatus.value === 'saved')

  return { emitValue, emitChange, autosaveError, effectiveSaving, effectiveSaved }
}
