import { computed, ref } from 'vue'
import { uiDatePad as pad } from '../utils/uiDatePicker'
import type { useUiDatePickerValue } from './useUiDatePickerValue'

export type UiDatePickerSegKey = 'd' | 'mo' | 'y' | 'h' | 'mi'

/**
 * Segment-Bearbeitung im Standardfeld von UiInputDatePicker (Teil `DatePickerField`): Tag/Monat/Jahr/Stunde/Minute
 * einzeln anwählen, mit ↑/↓ blättern, Ziffern tippen, mit ←/→/Tab wechseln; Enter/Leertaste klappt auf.
 */
export function useUiDatePickerSegments(
  v: ReturnType<typeof useUiDatePickerValue>,
  opts: {
    emitValue: (value: string) => void
    clear: () => void
    toggleOpen: () => void
    isOpen: () => boolean
    compact: () => boolean
    disabled: () => boolean
  },
) {
  const activeSeg = ref<UiDatePickerSegKey | null>(null)
  const segBuf = ref('')

  const segs = computed<{ key: UiDatePickerSegKey; sep: string }[]>(() => {
    if (v.isTimeOnly.value) return [{ key: 'h', sep: '' }, { key: 'mi', sep: ':' }]
    if (v.monthMode.value) return [{ key: 'mo', sep: '' }, { key: 'y', sep: '.' }]
    const base: { key: UiDatePickerSegKey; sep: string }[] = [{ key: 'd', sep: '' }, { key: 'mo', sep: '.' }, { key: 'y', sep: '.' }]
    return v.isDateTime.value ? [...base, { key: 'h', sep: ', ' }, { key: 'mi', sep: ':' }] : base
  })

  const weekdayLabel = computed(() => {
    const d = v.parsed.value?.date
    if (!d || v.isTimeOnly.value || v.monthMode.value) return ''
    return d.toLocaleDateString('de-CH', { weekday: 'short' })
  })

  function segText(k: UiDatePickerSegKey): string {
    const p = v.parsed.value
    if (!p) return ''
    if (k === 'y' && activeSeg.value === 'y' && segBuf.value) return segBuf.value.padStart(4, '0')
    if (k === 'h') return pad(p.h)
    if (k === 'mi') return pad(p.m)
    if (!p.date) return ''
    if (k === 'd') return pad(p.date.getDate())
    if (k === 'mo') return pad(p.date.getMonth() + 1)
    return String(p.date.getFullYear()).padStart(4, '0')
  }

  const daysIn = (y: number, mo: number) => new Date(y, mo, 0).getDate()

  /** Setzt ein Segment (mit Klemmung des Tags) und emittiert, sofern im erlaubten Bereich. */
  function applySeg(k: UiDatePickerSegKey, val: number): boolean {
    const now = new Date()
    const p = v.parsed.value
    let y = p?.date?.getFullYear() ?? now.getFullYear()
    let mo = (p?.date?.getMonth() ?? now.getMonth()) + 1
    let d = p?.date?.getDate() ?? now.getDate()
    let h = p ? p.h : now.getHours()
    let mi = p ? p.m : now.getMinutes()
    if (k === 'y') y = val
    else if (k === 'mo') mo = val
    else if (k === 'd') d = val
    else if (k === 'h') h = val
    else mi = val
    d = Math.min(d, daysIn(y, mo))
    const date = new Date(y, mo - 1, d)
    date.setFullYear(y)
    if (!v.isTimeOnly.value && v.outOfRange(date)) return false
    opts.emitValue(v.build(date, h, mi))
    return true
  }

  function segValue(k: UiDatePickerSegKey): number {
    const now = new Date()
    const p = v.parsed.value
    if (k === 'h') return p ? p.h : now.getHours()
    if (k === 'mi') return p ? p.m : now.getMinutes()
    if (k === 'y') return p?.date?.getFullYear() ?? now.getFullYear()
    if (k === 'mo') return (p?.date?.getMonth() ?? now.getMonth()) + 1
    return p?.date?.getDate() ?? now.getDate()
  }

  function stepSeg(k: UiDatePickerSegKey, delta: number) {
    segBuf.value = ''
    if (!v.hasValue.value) { // Start bei heute/jetzt
      const now = new Date()
      opts.emitValue(v.build(now, now.getHours(), now.getMinutes()))
      return
    }
    const val = segValue(k)
    const p = v.parsed.value!
    const wrap = (n: number, lo: number, hi: number) => (n < lo ? hi : n > hi ? lo : n)
    let n = val + delta
    if (k === 'h') n = wrap(n, 0, 23)
    else if (k === 'mi') n = wrap(n, 0, 59)
    else if (k === 'mo') n = wrap(n, 1, 12)
    else if (k === 'd') n = wrap(n, 1, daysIn(p.date!.getFullYear(), p.date!.getMonth() + 1))
    else n = Math.max(1, Math.min(9999, n))
    applySeg(k, n)
  }

  function moveSeg(delta: number): boolean {
    const i = segs.value.findIndex(s => s.key === activeSeg.value)
    const next = segs.value[i + delta]
    if (i < 0 || !next) return false
    segBuf.value = ''
    activeSeg.value = next.key
    return true
  }

  function typeDigit(k: UiDatePickerSegKey, digit: string) {
    const max = k === 'h' ? 23 : k === 'mi' ? 59 : k === 'mo' ? 12 : k === 'd' ? 31 : 9999
    let buf = segBuf.value + digit
    if (k !== 'y' && +buf > max) buf = digit
    const n = +buf
    if (k === 'y') {
      segBuf.value = buf.length >= 4 ? '' : buf
      if (buf.length >= 4 && n >= 1) applySeg('y', n)
      return
    }
    const min = k === 'd' || k === 'mo' ? 1 : 0
    if (n >= min) applySeg(k, n)
    if (buf.length >= 2 || n * 10 > max) { segBuf.value = ''; moveSeg(1) } else segBuf.value = buf
  }

  function selectSeg(k: UiDatePickerSegKey) {
    if (opts.disabled()) return
    segBuf.value = ''
    activeSeg.value = k
  }

  function onWrapFocus() {
    if (!opts.compact() && v.hasValue.value && !activeSeg.value) activeSeg.value = segs.value[0]?.key ?? null
  }

  function onWrapClick(e: MouseEvent) {
    // Klick in den Wertebereich (Trennzeichen) editiert nur, öffnet nicht
    if (!opts.compact() && v.hasValue.value && (e.target as HTMLElement).closest('.dp-segs')) return
    opts.toggleOpen()
  }

  function onWrapKey(e: KeyboardEvent) {
    if (opts.disabled()) return
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.toggleOpen(); return }
    if (opts.compact()) {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (!opts.isOpen()) opts.toggleOpen() }
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (!v.hasValue.value) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); stepSeg(segs.value[0]!.key, 0) }
      return
    }
    const k = activeSeg.value ?? segs.value[0]!.key
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      activeSeg.value = k
      stepSeg(k, e.key === 'ArrowUp' ? 1 : -1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      activeSeg.value = k
      moveSeg(e.key === 'ArrowRight' ? 1 : -1)
    } else if (e.key === 'Tab') {
      if (moveSeg(e.shiftKey ? -1 : 1)) e.preventDefault()
    } else if (/^\d$/.test(e.key)) {
      e.preventDefault()
      activeSeg.value = k
      typeDigit(k, e.key)
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      opts.clear()
    }
  }

  return { activeSeg, segs, weekdayLabel, segText, selectSeg, onWrapFocus, onWrapClick, onWrapKey }
}
