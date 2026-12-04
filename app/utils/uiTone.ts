// Ton-Namen (API von Komponenten: tone="danger" …) → Farbfamilie des 7×4-Systems (docs/brand-style-guide.md).
// Name bewusst nicht `UiTone`: der Soll-Wortschatz `UiTone` kommt aus utils/uiVariants.ts (Auto-Import-Kollision).
export type UiToneVarName = 'primary' | 'success' | 'warning' | 'danger' | 'error' | 'info' | 'ink' | 'neutral'
export const UI_TONE_VAR: Record<UiToneVarName, string> = {
  primary: '--pri', success: '--success', warning: '--warning', danger: '--error', error: '--error', info: '--info', ink: '--neu', neutral: '--neu',
}
/** `var(--error)` für tone 'danger'; unbekannte Töne fallen auf `--pri`. */
export const uiToneVar = (tone: string | null | undefined): string => `var(${UI_TONE_VAR[(tone ?? 'primary') as UiToneVarName] ?? '--pri'})`
/** Diagramm-Reihe i → Primary in den 4 Stufen (100/75/50/25 %). */
export const UI_CHART_VARS = ['--pri', '--pri-75', '--pri-50', '--pri-25'] as const
export const uiChartVar = (i: number): string => `var(${UI_CHART_VARS[((i % 4) + 4) % 4]})`
