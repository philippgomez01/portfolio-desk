/**
 * Link oder Knopf: EINE Regel für alle Kit-Bausteine, die je nach Ziel als `<NuxtLink>` (`to`), `<a>` (`href`) oder
 * `<button>` (weder noch) rendern — UiButton, UiIconButton, UiSidebarLink, UiAppRailLink, UiPill.
 *
 *   const { tag, isButton } = useUiLinkTag(() => ({ to: props.to, href: props.href }))
 *   <component :is="tag" :to="to" :href="href" :type="isButton ? 'button' : undefined">
 *
 * Optionen (Default = einfaches Verhalten, je Komponente wie bisher):
 *  - `disabled`: gesperrt → immer `<button>` (UiSidebarLink).
 *  - `routeInternalHref`: Sonderregeln von UiButton —
 *      · interne `href` ("/x", nicht "//host") gehen durch den Router (NuxtLink): ein rohes `<a href="/x">` ignoriert
 *        `app.baseURL` und bricht unter einer Preview-Basis aus der App aus;
 *      · Ausnahme `/api` und `/api/*`: Server-Routen (OAuth-Redirect, Download) bleiben echte `<a>` (Voll-Navigation),
 *        die Basis wird von Hand vorangestellt und der Tab-Konto-Pin als `?_acct=` angehängt (kein Header bei `<a href>`).
 *    Externe Ziele (http/https, mailto:, tel:, #anker, //host) bleiben immer rohe Anker.
 */
import { computed } from 'vue'
import { NuxtLink } from '#components'
import type { Component, ComputedRef } from 'vue'

export interface UiLinkTarget {
  to?: string | Record<string, unknown> | null
  href?: string | null
  disabled?: boolean
  /** Anker mit `download`: bleibt auch bei interner `href` ein echtes `<a>` (der Router würde sonst navigieren). */
  download?: boolean
}

export interface UiLinkTagOptions {
  /** UiButton-Regeln: interne `href` über den Router, `/api/*` als `<a>` mit baseURL + Tab-Konto-Pin. */
  routeInternalHref?: boolean
}

export interface UiLinkTag {
  /** NuxtLink-Komponente, `'a'` oder `'button'`. */
  tag: ComputedRef<Component | 'a' | 'button'>
  /** Rendert als `<button>`. */
  isButton: ComputedRef<boolean>
  /** Nur mit `routeInternalHref`: `href` ist ein interner Pfad und geht als `to` an NuxtLink. */
  internalHref: ComputedRef<boolean>
  /** Nur mit `routeInternalHref`: `href` fürs `<a>` (mit baseURL + Pin bei `/api`), sonst das rohe `href`. */
  anchorHref: ComputedRef<string | undefined>
}

/** `/api` oder `/api/…` (auch mit `?`/`#`): Server-Route, keine Vue-Router-Seite. */
export function uiIsApiPath(h: string): boolean {
  return h === '/api' || /^\/api[/?#]/.test(h)
}

/** Interner App-Pfad ("/x"), kein `//host`. */
export function uiIsInternalPath(h: string | null | undefined): h is string {
  return !!h && h.startsWith('/') && !h.startsWith('//')
}

/**
 * Explizites `active` gewinnt, sonst entscheidet die Route. Boolean-Props, die das nutzen, brauchen den Default
 * `active: undefined` — Vue castet einen fehlenden Boolean sonst auf `false`, und der Routen-Fallback wäre tot.
 */
export function uiNavActive(active: boolean | undefined, routeMatch: () => boolean): boolean {
  return active !== undefined ? active === true : routeMatch()
}

/** `app.baseURL`; ohne Nuxt (Komponententests der Tools ohne `useRuntimeConfig`) `/` statt Absturz. */
function appBaseURL(): string {
  try { return useRuntimeConfig().app.baseURL || '/' } catch { return '/' }
}

export function useUiLinkTag(target: () => UiLinkTarget, opts: UiLinkTagOptions = {}): UiLinkTag {
  const baseURL = opts.routeInternalHref ? appBaseURL() : '/'

  const internalHref = computed(() => {
    if (!opts.routeInternalHref) return false
    const { href: h, download } = target()
    if (download) return false
    return uiIsInternalPath(h) && !uiIsApiPath(h)
  })

  const anchorHref = computed(() => {
    const h = target().href ?? undefined
    if (!opts.routeInternalHref || !uiIsInternalPath(h)) return h
    const base = baseURL.endsWith('/') ? baseURL : `${baseURL}/`
    const path = base === '/' || h.startsWith(base) || h === base.slice(0, -1) || !uiIsApiPath(h)
      ? h
      : base.slice(0, -1) + h
    return path
  })

  const tag = computed<Component | 'a' | 'button'>(() => {
    const t = target()
    if (t.disabled) return 'button'
    if (t.to || internalHref.value) return NuxtLink as Component
    if (t.href) return 'a'
    return 'button'
  })

  const isButton = computed(() => tag.value === 'button')

  return { tag, isButton, internalHref, anchorHref }
}
