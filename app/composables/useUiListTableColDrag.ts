// Teil von UiListTable (components/ui/list/Table.vue): Spalten verschieben durch Ziehen des Spaltenkopfs (oder des Griffs in der
// Kopf-Pille) — Vorschau-Reihenfolge per CSS-`order`, FLIP-Animation, Mitscrollen am Rand, emit `move` beim Loslassen.
//
// Spalten verschieben (movable): den Spaltenkopf selbst ziehen (Maus/Stift, ab 5px Bewegung — ein Klick sortiert weiter; Cursor grab). Kopf + Zeilen
// zeigen live die Vorschau-Reihenfolge (FLIP-Animation); emit `move` erst beim Loslassen. Kein eigenes Griff-Icon mehr. Tastatur/Touch: Spaltenmenü
// «Nach links/rechts verschieben» (emit `move` wie beim Ziehen; nur innerhalb der eigenen Gruppe angeheftet/lose).
// Pointer-Events statt HTML5-Drag: funktioniert auch, wenn der Druck auf dem Titel-Knopf beginnt (Firefox startet dort keinen nativen Drag).
// Touch zieht nicht (würde mit dem Scrollen kollidieren) — dort «Nach links/rechts verschieben» im Spaltenmenü.
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { UiListTableColumn } from '../utils/uiListTypes'

export function useUiListTableColDrag(o: {
  cols: ComputedRef<UiListTableColumn[]>
  rootEl: Ref<HTMLElement | null>
  headEl: Ref<HTMLElement | null>
  resizing: Ref<string | null>
  emit: (event: any, ...args: any[]) => void
  /** Ziehen beginnt: Spaltenmenü und Filter-Popover schliessen. */
  onStart: () => void
  /** Spalte der gerade offenen Kopf-Pille (für deren Griff). */
  pillCol: () => UiListTableColumn | undefined
}) {
  const { cols, rootEl, headEl, resizing, emit } = o
  const dragKey = ref<string | null>(null)
  /** Einfügeindex unter den movable Nicht-Drag-Spalten. */
  const previewIdx = ref<number | null>(null)
  const movableOthers = (dk: string) => cols.value.filter((c) => c.movable && c.key !== dk)
  const previewMovable = computed(() => {
    const dk = dragKey.value, idx = previewIdx.value
    const drag = cols.value.find((c) => c.key === dk)
    if (!dk || idx == null || !drag?.movable) return null
    const mv = movableOthers(dk)
    mv.splice(Math.min(idx, mv.length), 0, drag)
    return mv
  })
  const viewCols = computed(() => {
    const mv = previewMovable.value
    if (!mv) return cols.value
    let n = 0
    return cols.value.map((c) => c.movable ? mv[n++]! : c)
  })
  const viewIndex = computed(() => new Map(viewCols.value.map((c, i) => [c.key, i])))
  const orderStyle = (k: string) => dragKey.value ? { order: viewIndex.value.get(k) ?? 0 } : undefined
  const selOrder = computed(() => dragKey.value ? { order: -1 } : undefined)
  const actOrder = computed(() => dragKey.value ? { order: 9999 } : undefined)

  function startColDrag(k: string) {
    dragKey.value = k
    previewIdx.value = movableOthers(k).findIndex((c) => cols.value.findIndex((x) => x.key === c.key) > cols.value.findIndex((x) => x.key === k))
    if (previewIdx.value < 0) previewIdx.value = movableOthers(k).length
  }
  function dragOverAt(clientX: number) {
    const dk = dragKey.value, head = headEl.value
    if (!dk || !head) return
    const x = clientX - head.getBoundingClientRect().left
    let idx = 0
    for (const el of Array.from(head.querySelectorAll<HTMLElement>('.th-cell[data-col]'))) {
      const k = el.dataset.col!
      if (k === dk || !cols.value.find((c) => c.key === k)?.movable) continue
      if (el.offsetLeft + el.offsetWidth / 2 < x) idx++
    }
    // Angeheftete und lose Spalten bleiben getrennt: Ziehen nur innerhalb der eigenen Gruppe.
    const others = movableOthers(dk), nPin = others.filter((c) => c.pinned).length
    previewIdx.value = cols.value.find((c) => c.key === dk)?.pinned ? Math.min(idx, nPin) : Math.max(idx, nPin)
    // Am Rand horizontal mitscrollen (viele Spalten).
    const sc = rootEl.value
    if (sc) {
      const b = sc.getBoundingClientRect(), edge = 48
      if (clientX < b.left + edge) sc.scrollLeft -= 14
      else if (clientX > b.right - edge) sc.scrollLeft += 14
    }
  }
  function commitColDrag() {
    const from = dragKey.value, mv = previewMovable.value
    onDragEnd()
    if (!from || !mv) return
    const orig = cols.value.filter((c) => c.movable).map((c) => c.key).join('|')
    if (mv.map((c) => c.key).join('|') === orig) return
    const i = mv.findIndex((c) => c.key === from)
    if (mv[i + 1]) emit('move', { from, to: mv[i + 1]!.key, after: false })
    else if (mv[i - 1]) emit('move', { from, to: mv[i - 1]!.key, after: true })
  }
  function onDragEnd() { dragKey.value = null; previewIdx.value = null }

  const HEAD_DRAG_PX = 5
  let hd: { k: string; x: number; y: number; id: number; started: boolean } | null = null
  /** Nach einem Zieh-Vorgang den folgenden Klick (Sortieren) schlucken. */
  let headDragged = false
  function onHeadPointerDown(e: PointerEvent, c: UiListTableColumn) {
    if (!c.movable || e.button !== 0 || e.pointerType === 'touch' || resizing.value) return
    if ((e.target as HTMLElement).closest?.('.th-resize, .th-menu, .th-filter, .th-hint')) return
    hd = { k: c.key, x: e.clientX, y: e.clientY, id: e.pointerId, started: false }
    window.addEventListener('pointermove', onHeadPointerMove)
    window.addEventListener('pointerup', onHeadPointerUp)
    window.addEventListener('pointercancel', endHeadPointer)
  }
  /** Griff in der Kopf-Pille (zwischen ← und →): ziehen verschiebt die Spalte wie das Ziehen des Kopfs selbst. */
  function onGripPointerDown(e: PointerEvent) {
    const c = o.pillCol()
    if (!c?.movable || e.button !== 0 || resizing.value) return
    e.preventDefault()
    hd = { k: c.key, x: e.clientX, y: e.clientY, id: e.pointerId, started: false }
    window.addEventListener('pointermove', onHeadPointerMove)
    window.addEventListener('pointerup', onHeadPointerUp)
    window.addEventListener('pointercancel', endHeadPointer)
  }
  function onHeadPointerMove(e: PointerEvent) {
    if (!hd || e.pointerId !== hd.id) return
    if (!hd.started) {
      if (Math.hypot(e.clientX - hd.x, e.clientY - hd.y) < HEAD_DRAG_PX) return
      hd.started = true
      o.onStart()
      startColDrag(hd.k)
      if (typeof getSelection === 'function') getSelection()?.removeAllRanges()
    }
    e.preventDefault()
    dragOverAt(e.clientX)
  }
  function onHeadPointerUp(e: PointerEvent) {
    if (!hd || e.pointerId !== hd.id) return
    const started = hd.started
    endHeadPointer()
    if (!started) return
    headDragged = true
    setTimeout(() => { headDragged = false }, 300)
    commitColDrag()
  }
  function endHeadPointer() {
    hd = null
    window.removeEventListener('pointermove', onHeadPointerMove)
    window.removeEventListener('pointerup', onHeadPointerUp)
    window.removeEventListener('pointercancel', endHeadPointer)
    if (dragKey.value && !previewMovable.value) onDragEnd()
  }
  function onHeadClickCapture(e: MouseEvent) {
    if (!headDragged) return
    headDragged = false
    e.preventDefault(); e.stopPropagation()
  }
  /** Läuft gerade ein Zieh-Vorgang des Kopfs (Schwelle überschritten)? */
  const isHeadDragging = () => !!hd?.started
  if (import.meta.client) onBeforeUnmount(() => { endHeadPointer(); onDragEnd() })

  // FLIP: x-Position je Spalte vor der Änderung merken, danach Differenz als transform auf Kopf + Zeilen animieren.
  const reduceMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  function headLefts() {
    const m = new Map<string, number>()
    headEl.value?.querySelectorAll<HTMLElement>('.th-cell[data-col]').forEach((el) => m.set(el.dataset.col!, el.offsetLeft))
    return m
  }
  watch(previewIdx, () => {
    if (reduceMotion() || !headEl.value) return
    const before = headLefts()
    nextTick(() => {
      const root = rootEl.value
      if (!root) return
      const after = headLefts()
      const moved = new Map<string, number>()
      before.forEach((l, k) => { const dx = l - (after.get(k) ?? l); if (Math.abs(dx) >= 1) moved.set(k, dx) })
      if (!moved.size) return
      const els: HTMLElement[] = []
      root.querySelectorAll<HTMLElement>('[data-col]').forEach((el) => {
        const dx = moved.get(el.dataset.col!)
        if (dx == null) return
        el.style.transition = 'none'
        el.style.transform = `translateX(${dx}px)`
        els.push(el)
      })
      void root.offsetWidth
      for (const el of els) { el.style.transition = 'transform 150ms ease'; el.style.transform = '' }
      setTimeout(() => { for (const el of els) el.style.transition = '' }, 200)
    })
  }, { flush: 'pre' })

  return { dragKey, viewCols, orderStyle, selOrder, actOrder, onHeadPointerDown, onGripPointerDown, onHeadClickCapture, isHeadDragging }
}
