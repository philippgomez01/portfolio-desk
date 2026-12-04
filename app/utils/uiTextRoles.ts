// ui-kit util — Text-Rollen: Kit-Bausteine nennen eine ROLLE (`uiText('table-cell')`), jedes Tool ordnet ihr eine seiner
// Text-Stufen zu. Das Ergebnis ist der Klassenname der Stufe — die Rolle übernimmt damit alles, was die Stufe hat
// (Schrift, Grösse, Gewicht, Zeilenhöhe, Laufweite, auch je Modus), ohne dass etwas doppelt gepflegt wird.
// Zuordnung im Tool an EINER Stelle: `app/app.config.ts` → `uiTextRoles: { 'table-cell': 'p-xs' }` (plugins/ui-text-roles.ts).
// Rollen-Liste: theme/stil-vertrag.json → `textRollen`. Doku: docs/brand-style-guide.md «Text-Rollen».
import { shallowRef } from 'vue'
import vertrag from '../theme/stil-vertrag.json' with { type: 'json' }

export type UiTextRole =
  | 'hint' | 'hint-strong' | 'meta' | 'meta-strong' | 'small' | 'small-strong' | 'body' | 'body-strong'
  | 'large' | 'large-strong' | 'lead' | 'lead-strong' | 'intro' | 'intro-strong'
  | 'title' | 'title-page' | 'title-large' | 'title-hero' | 'display'
  | 'button' | 'label' | 'value' | 'nav' | 'nav-active' | 'quote' | 'touch'
  | 'emphasis' | 'table-head' | 'table-cell' | 'menu' | 'title-card' | 'title-dialog' | 'title-section' | 'kpi' | 'kpi-large' | 'code'

export interface UiTextRoleEntry {
  name: UiTextRole
  /** `text` = Grössenreihe, `titel` = Überschriften, `bedienung` = Bedienelemente, `ort` = Stelle, die sonst ihrer `base` folgt. */
  gruppe: 'text' | 'titel' | 'bedienung' | 'ort'
  label: string
  wofuer: string
  /** Klasse im Kit-Standard (nur Rollen ohne `base`). */
  default?: string
  /** Ohne eigene Zuordnung folgt die Rolle dieser Rolle. */
  base?: UiTextRole
}

export type UiTextRoleMap = Partial<Record<UiTextRole, string>>

export const UI_TEXT_ROLES = vertrag.textRollen as readonly UiTextRoleEntry[]
/** Klassen, auf die eine Rolle zeigen darf: die 21 Stufen und die 6 Spezial-Klassen. */
export const UI_TEXT_TARGETS: readonly string[] = vertrag.textZiele

const BY_NAME = new Map(UI_TEXT_ROLES.map((r) => [r.name, r]))
const mapping = shallowRef<UiTextRoleMap>({})

/** Zuordnung des Tools setzen (ersetzt die bisherige). Unbekannte Rollen/Klassen werden gemeldet und ignoriert. */
export function setUiTextRoles(map?: Record<string, unknown> | null): void {
  const next: UiTextRoleMap = {}
  for (const [role, value] of Object.entries(map ?? {})) {
    const cls = typeof value === 'string' ? value.replace(/^\./, '') : ''
    if (!BY_NAME.has(role as UiTextRole)) console.warn(`[ui-kit] uiTextRoles: unbekannte Rolle «${role}»`)
    else if (!UI_TEXT_TARGETS.includes(cls)) console.warn(`[ui-kit] uiTextRoles.${role}: «${String(value)}» ist keine Text-Klasse`)
    else next[role as UiTextRole] = cls
  }
  mapping.value = next
}

/** Klasse (ohne Punkt) einer Rolle: Zuordnung des Tools → sonst die der `base`-Rolle → sonst Kit-Standard. */
export function uiText(role: UiTextRole): string {
  const own = mapping.value[role]
  if (own) return own
  const r = BY_NAME.get(role)
  if (!r) return ''
  return r.base ? uiText(r.base) : r.default!
}
