import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { uiDatePopoverStyle } from '../utils/uiDatePicker'
import { useUiFloatingLayer } from './useUiFloatingLayer'

/**
 * Gemeinsamer Kern der Datums-Picker: Popover am Anker öffnen, positionieren (auch bei Scroll/Resize), mobil als
 * Bottom-Sheet, Klick daneben schliesst. `rootRef` = Anker (Wurzel des Pickers), `shellRef` = `DatePopover`-Teil
 * (liefert das Popover-Element). `width()` = Breite, mit der die Position am rechten Rand rechnet.
 * Overlay-Stapel (`useUiFloatingLayer`): offen = leichte Ebene; ESC im Popover schliesst wie bisher lokal in DatePopover
 * (stopPropagation → `dismiss`), liegt der Fokus ausserhalb, schliesst der Stapel per `onOutside` (beide Picker schliessen
 * bei `dismiss` und «daneben» gleich) — statt des Dialogs darunter. Klick daneben: pointerdown (Capture) am document.
 */
export function useUiDatePickerPopover(opts: { width: () => number; onOutside: () => void }) {
  const rootRef = ref<HTMLElement | null>(null)
  const shellRef = ref<{ popEl: HTMLElement | null } | null>(null)
  const open = ref(false)
  const sheet = ref(false)
  const popoverStyle = ref<Record<string, string>>({})

  /** Das Popover-Element (`.dp-popover` / `.dr-popover`), solange offen. */
  const popEl = computed(() => shellRef.value?.popEl ?? null)

  function updatePosition() {
    if (!rootRef.value) return
    const rect = rootRef.value.getBoundingClientRect()
    const h = popEl.value?.offsetHeight ?? 420
    popoverStyle.value = uiDatePopoverStyle(rect, h, opts.width(), { width: window.innerWidth, height: window.innerHeight })
  }

  function onViewportChange() {
    if (open.value && !sheet.value) updatePosition()
  }

  /** Mobil (≤ 720px) wird das Popover zum Bottom-Sheet — beim Öffnen bestimmen. */
  function detectSheet() {
    sheet.value = window.matchMedia('(max-width: 720px)').matches
  }

  /** Aufklappen und nach dem Rendern (und nochmals im nächsten Frame) positionieren. */
  function show() {
    open.value = true
    nextTick(() => { updatePosition(); requestAnimationFrame(updatePosition) })
  }

  /** Tageszelle mit `data-iso` nach dem Rendern fokussieren (Getter: Tag erst dann lesen). */
  function focusDay(iso: string | (() => string)) {
    nextTick(() => popEl.value?.querySelector<HTMLElement>(`[data-iso="${typeof iso === 'function' ? iso() : iso}"]`)?.focus())
  }

  useUiFloatingLayer({
    open: () => open.value,
    onClose: () => { if (open.value) opts.onOutside() },
    outside: { inside: () => [rootRef.value, popEl.value], onOutside: () => opts.onOutside() },
  })

  onMounted(() => {
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('resize', onViewportChange)
    window.removeEventListener('scroll', onViewportChange, true)
  })

  return { rootRef, shellRef, popEl, open, sheet, popoverStyle, detectSheet, show, focusDay, updatePosition }
}
