import { uiText } from '../utils/uiTextRoles'

/**
 * v-tooltip — instant, gestylte Tooltips statt der langsamen, hässlichen
 * nativen `title`-Bubble (Browser-Delay ~1s).
 *
 *   <button v-tooltip="'Löschen'">…</button>
 *   <UiIconButton v-tooltip="label" />   (intern in UiIconButton/UiButton/UiInput verdrahtet)
 *
 * EIN geteilter DOM-Knoten (Singleton) für die ganze App — kein Node pro
 * Element. Erscheint SOFORT beim Hover/Focus, verschwindet bei Leave/Scroll/
 * Click/Blur. Styling = `theme/base.css` `.ui-tooltip` (invertierte
 * Ink-Bubble, adaptiv Light/Dark, kein Drop-Shadow — Popup-Regel).
 *
 * Universelles Plugin (nicht .client): die Direktive muss auch beim SSR
 * auflösbar sein, sonst „Failed to resolve directive". Die Hooks
 * (mounted/updated/beforeUnmount) laufen ohnehin nur im Client.
 *
 * Jedes Kit-Target MUSS diese Datei mitsyncen (sync.mjs kopiert
 * `plugins/` → `app/plugins`) — ohne sie crasht JEDE Seite mit
 * `<UiButton>`/`<UiIconButton>`/`<UiInput>` bei SSR, weil die Komponenten
 * `v-tooltip` intern unconditional binden.
 */
export default defineNuxtPlugin((nuxtApp) => {
  let tip: HTMLElement | null = null
  let currentEl: HTMLElement | null = null

  function ensureTip(): HTMLElement {
    if (tip) return tip
    tip = document.createElement('div')
    tip.className = `ui-tooltip ${uiText('meta')}`
    tip.setAttribute('role', 'tooltip')
    // An <html>, nicht <body>: bei offenem rechten Dock-Panel ist body ein beschnittener
    // fixed-Viewport (contain: layout, overflow: hidden) – der Tooltip über dem Panel würde abgeschnitten.
    document.documentElement.appendChild(tip)
    return tip
  }

  function position(el: HTMLElement, t: HTMLElement) {
    const r = el.getBoundingClientRect()
    // messen mit sichtbarer, aber transparenter Bubble
    t.style.visibility = 'hidden'
    t.classList.add('is-visible')
    const tr = t.getBoundingClientRect()
    const gap = 8
    let top = r.top - tr.height - gap
    let placement: 'top' | 'bottom' = 'top'
    if (top < 4) {
      top = r.bottom + gap
      placement = 'bottom'
    }
    let left = r.left + r.width / 2 - tr.width / 2
    left = Math.max(6, Math.min(left, window.innerWidth - tr.width - 6))
    t.style.top = `${Math.round(top)}px`
    t.style.left = `${Math.round(left)}px`
    t.dataset.placement = placement
    t.style.visibility = ''
  }

  function show(el: HTMLElement) {
    const text = (el as any).__tipText as string
    if (!text) return
    const t = ensureTip()
    t.textContent = text
    currentEl = el
    position(el, t)
    t.classList.add('is-visible')
  }

  function hide() {
    if (tip) tip.classList.remove('is-visible')
    currentEl = null
  }

  const onEnter = (e: Event) => show(e.currentTarget as HTMLElement)
  const onLeave = () => hide()

  if (import.meta.client) {
    // Tooltip folgt keinem Scroll — verstecken, statt wegzufliegen.
    window.addEventListener('scroll', () => { if (currentEl) hide() }, true)
    window.addEventListener('resize', () => { if (currentEl) hide() }, true)
  }

  nuxtApp.vueApp.directive('tooltip', {
    mounted(el: HTMLElement, binding) {
      ;(el as any).__tipText = binding.value == null ? '' : String(binding.value)
      // native title unterdrücken, damit keine zweite langsame Bubble kommt
      if (el.getAttribute('title')) el.removeAttribute('title')
      el.addEventListener('mouseenter', onEnter)
      el.addEventListener('mouseleave', onLeave)
      el.addEventListener('focus', onEnter)
      el.addEventListener('blur', onLeave)
      el.addEventListener('click', onLeave)
    },
    updated(el: HTMLElement, binding) {
      ;(el as any).__tipText = binding.value == null ? '' : String(binding.value)
      if (el.getAttribute('title')) el.removeAttribute('title')
      if (currentEl === el && tip) tip.textContent = (el as any).__tipText
    },
    beforeUnmount(el: HTMLElement) {
      el.removeEventListener('mouseenter', onEnter)
      el.removeEventListener('mouseleave', onLeave)
      el.removeEventListener('focus', onEnter)
      el.removeEventListener('blur', onLeave)
      el.removeEventListener('click', onLeave)
      if (currentEl === el) hide()
    },
  })
})
