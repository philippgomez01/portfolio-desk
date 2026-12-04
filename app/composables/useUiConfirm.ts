// Promise-basierter Bestätigungsdialog (Ersatz für window.confirm):
//   const confirm = useUiConfirm()
//   if (!await confirm({ title: 'Löschen?', message: '…', confirmLabel: 'Löschen', tone: 'error' })) return
// Gerendert vom einmal gemounteten <UiConfirmHost />.
// `message`: \n bleibt als Zeilenumbruch erhalten (white-space: pre-line).
// Mehrere gleichzeitige Aufrufe werden nacheinander gestellt. Ohne gemounteten Host: Fallback auf window.confirm.
import { createUiHostRegistry } from '../utils/uiHostRegistry'

export interface UiConfirmOptions {
  title?: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  /** `error` = destruktiv (roter Bestätigen-Knopf), `primary` = Standard. @deprecated `danger` — nutze 'error' (wirkt gleich). */
  tone?: 'error' | 'primary' | 'danger'
}

interface Pending extends UiConfirmOptions { resolve: (v: boolean) => void }

const queue = ref<Pending[]>([])
// Nur ein UiConfirmHost rendert (AppShell und Dock mounten beide einen): «erster gemounteter Host gewinnt».
const hosts = createUiHostRegistry()

export function claimConfirmHost(id: symbol): void { hosts.claim(id) }
export function releaseConfirmHost(id: symbol): void { hosts.release(id) }
export function isConfirmHost(id: symbol): boolean { return hosts.isActive(id) }

/**
 * Bestätigungsdialog als Promise (statt window.confirm).
 * @example const confirm = useUiConfirm()
 * @example if (!await confirm({ title: 'Löschen?', message: 'Nicht rückgängig.', confirmLabel: 'Löschen', tone: 'error' })) return
 */
export function useUiConfirm() {
  const current = computed(() => queue.value[0] ?? null)

  function answer(value: boolean) {
    const [first, ...rest] = queue.value
    if (!first) return
    queue.value = rest
    first.resolve(value)
  }

  function confirm(opts: UiConfirmOptions = {}): Promise<boolean> {
    if (!hosts.hasAny()) {
      const text = [opts.title, opts.message].filter(Boolean).join('\n\n')
      return Promise.resolve(typeof window !== 'undefined' ? window.confirm(text) : false)
    }
    return new Promise<boolean>((resolve) => { queue.value = [...queue.value, { ...opts, resolve }] })
  }

  // Aufruf direkt: `confirm(opts)`; Zustand für den Host als Eigenschaften.
  return Object.assign(confirm, { current, answer })
}
