/**
 * Höhen-Animation für Aufklapper (UiCard `collapse`, UiAccordion): misst den Inhalt per JS, damit
 * `<Transition>` zwischen 0 und `auto` animieren kann. Die CSS-Transition (height/opacity) liefert die Komponente.
 *
 *   const { onEnter, onAfterEnter, onBeforeLeave, onLeave } = useUiCollapseTransition()
 *   <Transition @enter="onEnter" @after-enter="onAfterEnter" @before-leave="onBeforeLeave" @leave="onLeave">
 */
export interface UiCollapseTransition {
  onEnter: (el: Element) => void
  onAfterEnter: (el: Element) => void
  onBeforeLeave: (el: Element) => void
  onLeave: (el: Element) => void
}

function onEnter(el: Element) {
  const e = el as HTMLElement
  e.style.height = '0'
  e.style.opacity = '0'
  void e.offsetHeight // Reflow erzwingen, damit die Startwerte committed sind
  e.style.height = `${e.scrollHeight}px`
  e.style.opacity = '1'
}
function onAfterEnter(el: Element) {
  const e = el as HTMLElement
  e.style.height = ''
  e.style.opacity = ''
}
function onBeforeLeave(el: Element) {
  const e = el as HTMLElement
  e.style.height = `${e.scrollHeight}px`
  e.style.opacity = '1'
}
function onLeave(el: Element) {
  const e = el as HTMLElement
  void e.offsetHeight
  e.style.height = '0'
  e.style.opacity = '0'
}

const hooks: UiCollapseTransition = Object.freeze({ onEnter, onAfterEnter, onBeforeLeave, onLeave })

export function useUiCollapseTransition(): UiCollapseTransition {
  return hooks
}
