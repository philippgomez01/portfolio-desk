// Positioniert ein nach <body> teleportiertes Popover (position: fixed) am Anker:
// öffnet nach unten (Feld wird bei Platzmangel erst hochgescrollt), klappt zuletzt nach oben — immer über `top`,
// nie über dem Anker; Bezug ist der Visual Viewport (iOS-Tastatur), begrenzt max-height auf den
// verfügbaren Platz und hält es horizontal im Viewport. Läuft beim Scrollen
// (capture) und Resize mit; verschwindet der Anker aus dem sichtbaren Bereich
// (Viewport oder clippender Scroll-Container), meldet `onHidden` — nie freischwebend.
import type { Ref, CSSProperties } from 'vue'

export interface UseAnchoredFloatingOptions {
  /** Abstand Anker ↔ Popover in px (Default 4). */
  gap?: number
  /** Obergrenze der Höhe in px (Default 360). */
  maxHeight?: number
  /** Unter diesem freien Platz (oder der Popover-Höhe, falls kleiner) wird nach oben geöffnet (Default 200). */
  flipThreshold?: number
  /** Abstand zum Viewport-Rand in px (Default 8). */
  viewportPad?: number
  /** Das Popover-Element (für Höhe/Breite-Messung). */
  floatingRef?: Ref<HTMLElement | null>
  /** Anker nicht mehr sichtbar → Aufrufer schliesst. */
  onHidden?: () => void
}

function clippedAway(el: HTMLElement, r: DOMRect): boolean {
  let p = el.parentElement
  while (p && p !== document.body && p !== document.documentElement) {
    const cs = getComputedStyle(p)
    if (/(auto|scroll|hidden|clip)/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
      const pr = p.getBoundingClientRect()
      if (r.bottom <= pr.top || r.top >= pr.bottom || r.right <= pr.left || r.left >= pr.right) return true
    }
    p = p.parentElement
  }
  return false
}

export function useAnchoredFloating(
  anchorRef: Ref<HTMLElement | null>,
  open: Ref<boolean>,
  opts: UseAnchoredFloatingOptions = {},
) {
  const gap = opts.gap ?? 4
  const maxH = opts.maxHeight ?? 360
  const flip = opts.flipThreshold ?? 200
  const pad = opts.viewportPad ?? 8

  const style = ref<CSSProperties>({ position: 'fixed', visibility: 'hidden', zIndex: 'var(--z-popover, 2200)' })
  const placement = ref<'bottom' | 'top'>('bottom')

  let scrolledForOpen = false

  /** Sichtbarer Bereich in Layout-Viewport-Koordinaten (wie getBoundingClientRect / position: fixed). */
  function visibleArea() {
    const vv = window.visualViewport
    const vw = document.documentElement.clientWidth
    if (!vv) return { top: 0, bottom: window.innerHeight, vw }
    return { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, vw }
  }

  /** Bringt das Feld nahe an den oberen Rand des sichtbaren Bereichs (einmal pro Öffnen). */
  function scrollAnchorUp(anchor: HTMLElement, delta: number) {
    if (delta < 1) return
    let p = anchor.parentElement
    while (p && p !== document.body && p !== document.documentElement) {
      const cs = getComputedStyle(p)
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight + 1) {
        const before = p.scrollTop
        p.scrollTop = before + delta
        if (p.scrollTop !== before) return
      }
      p = p.parentElement
    }
    const root = (document.querySelector('.bdock-app-root') as HTMLElement | null) ?? null
    if (root && root.scrollHeight > root.clientHeight) { root.scrollTop += delta; return }
    window.scrollBy(0, delta)
  }

  function update() {
    if (typeof window === 'undefined') return
    const anchor = anchorRef.value
    if (!open.value || !anchor) return
    let r = anchor.getBoundingClientRect()
    const vis = visibleArea()
    const vw = vis.vw
    if (r.bottom < vis.top || r.top > vis.bottom || r.right < 0 || r.left > vw || clippedAway(anchor, r)) {
      opts.onHidden?.()
      return
    }
    const fl = opts.floatingRef?.value
    // Natürliche Inhaltshöhe (scrollHeight + Rahmen), unabhängig von der aktuellen max-height.
    const natH = fl ? fl.scrollHeight + (fl.offsetHeight - fl.clientHeight) : 0
    const w = fl ? fl.offsetWidth : r.width
    const h = Math.min(natH || maxH, maxH)
    // Mobil: Tab-Bar (--bottomnav-h) und fixierte Fussleisten nehmen unten Platz → dort nicht öffnen.
    const navH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bottomnav-h')) || 0
    // Bei offener iOS-Tastatur schrumpft nur der Visual Viewport (innerHeight bleibt) → dessen Unterkante zählt.
    const kbd = window.innerHeight - vis.bottom > 80
    let below = vis.bottom - (kbd ? 0 : navH) - r.bottom - gap - pad
    let above = r.top - vis.top - gap - pad

    // Touch/kleiner Viewport, unten zu wenig Platz: erst das Feld nach oben scrollen, dann unten öffnen.
    if (below < Math.min(h, flip) && !scrolledForOpen) {
      scrolledForOpen = true
      const coarse = window.matchMedia?.('(pointer: coarse)').matches || vis.bottom - vis.top < 600
      if (coarse) {
        scrollAnchorUp(anchor, r.top - (vis.top + pad + 12))
        r = anchor.getBoundingClientRect()
        below = vis.bottom - (kbd ? 0 : navH) - r.bottom - gap - pad
        above = r.top - vis.top - gap - pad
      }
    }
    const up = below < Math.min(h, flip) && above > below
    placement.value = up ? 'top' : 'bottom'
    // Nach oben nie über den freien Platz hinaus (sonst ragt das Menü ins Feld); nach unten Mindesthöhe 80.
    const avail = up ? Math.max(above, 0) : Math.max(below, 80)
    const mh = Math.min(maxH, avail)
    const hh = Math.min(h, mh)

    // Hat <body> einen eigenen Containing Block für fixed (contain/transform, z.B. Chat-Seitenpanel),
    // sind Koordinaten relativ zu body.
    let ox = 0
    let oy = 0
    const cs = getComputedStyle(document.body)
    if (/(layout|paint|strict|content)/.test(cs.contain) || (cs.transform && cs.transform !== 'none')) {
      const b = document.body.getBoundingClientRect()
      ox = b.left
      oy = b.top
    }
    let left = r.left
    if (left + w > vw - pad) left = r.right - w
    left = Math.max(pad, Math.min(left, vw - w - pad))

    // Immer über `top` (auch nach oben): Unterkante = r.top - gap, nie im Feld.
    const top = up ? r.top - gap - hh : r.bottom + gap
    style.value = {
      position: 'fixed',
      left: `${left - ox}px`,
      top: `${top - oy}px`,
      minWidth: `${r.width}px`,
      maxHeight: `${mh}px`,
      zIndex: 'var(--z-popover, 2200)',
      visibility: 'visible',
    }
  }

  function onScroll(e: Event) {
    // Scrollen innerhalb des Popovers selbst verschiebt nichts.
    const fl = opts.floatingRef?.value
    if (fl && e.target instanceof Node && fl.contains(e.target)) return
    update()
  }

  function detach() {
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('resize', update)
    window.visualViewport?.removeEventListener('scroll', update)
  }

  watch(open, (isOpen) => {
    if (typeof window === 'undefined') return
    if (isOpen) {
      style.value = { ...style.value, visibility: 'hidden' }
      scrolledForOpen = false
      nextTick(update)
      window.addEventListener('scroll', onScroll, true)
      window.addEventListener('resize', update)
      window.visualViewport?.addEventListener('resize', update)
      window.visualViewport?.addEventListener('scroll', update)
    } else {
      detach()
    }
  })
  onBeforeUnmount(() => {
    if (typeof window === 'undefined') return
    detach()
  })

  return { style, placement, update }
}
