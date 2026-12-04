// ui-kit util — reine Farb-Helfer für UiInput type="color" / ColorPicker (kein Vue, auch im Test nutzbar).

export interface UiRgba { r: number; g: number; b: number; a: number }
export interface UiHsva { h: number; s: number; v: number; a: number }
export interface UiHsla { h: number; s: number; l: number; a: number }

export function clampNum(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n))
}
const pad2 = (n: number) => Math.round(n).toString(16).padStart(2, '0')

/** `#abc`, `abc`, `#aabbcc`, `#aabbccdd`, `#abcd`, `rgb()/rgba()` → RGBA (a 0..1) oder null. */
export function parseColor(str: string): UiRgba | null {
  const v = (str ?? '').trim()
  const hm = v.match(/^#?([0-9a-f]{3,8})$/i)
  if (hm) {
    let hex = hm[1]!
    if (hex.length === 3 || hex.length === 4) hex = hex.split('').map(c => c + c).join('')
    if (hex.length !== 6 && hex.length !== 8) return null
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
      a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
    }
  }
  const m = v.match(/^rgba?\(\s*(\d+)\s*[,\s]\s*(\d+)\s*[,\s]\s*(\d+)\s*(?:[,/]\s*([\d.]+%?))?\s*\)$/i)
  if (m) {
    let a = 1
    if (m[4] != null) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])
    if (!Number.isFinite(a)) return null
    return { r: clampNum(+m[1]!, 0, 255), g: clampNum(+m[2]!, 0, 255), b: clampNum(+m[3]!, 0, 255), a: clampNum(a, 0, 1) }
  }
  return null
}

/** `#RRGGBB` bzw. mit `withAlpha` `#RRGGBBAA` (Grossbuchstaben). */
export function rgbaToHex(c: UiRgba, withAlpha = false): string {
  const base = `#${pad2(c.r)}${pad2(c.g)}${pad2(c.b)}`
  return (withAlpha ? base + pad2(c.a * 255) : base).toUpperCase()
}

/** Normalisiert Nutzereingabe zu `#RRGGBB` (ohne alpha; ein Alpha-Anteil wird verworfen) bzw. `#RRGGBBAA` (alpha:true, Alpha 1 → `#RRGGBB`). null = ungültig. */
export function normalizeHex(input: string, alpha = false): string | null {
  const t = (input ?? '').trim()
  if (!/^#?[0-9a-f]{3,8}$/i.test(t)) return null
  const p = parseColor(t)
  if (!p) return null
  return rgbaToHex(p, alpha && p.a < 1)
}

export function rgbaToCss(c: UiRgba): string {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${Math.round(c.a * 100) / 100})`
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? (d / max) * 100 : 0, v: max * 100 }
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360
  s /= 100; v /= 100
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let r = 0, g = 0, b = 0
  if (h < 60) { r = c; g = x } else if (h < 120) { r = x; g = c }
  else if (h < 180) { g = c; b = x } else if (h < 240) { g = x; b = c }
  else if (h < 300) { r = x; b = c } else { r = c; b = x }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  const l = (max + min) / 2
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  return { h, s: s * 100, l: l * 100 }
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360
  s /= 100; l /= 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r = 0, g = 0, b = 0
  if (h < 60) { r = c; g = x } else if (h < 120) { r = x; g = c }
  else if (h < 180) { g = c; b = x } else if (h < 240) { g = x; b = c }
  else if (h < 300) { r = x; b = c } else { r = c; b = x }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }
}

/* ---- Palette / Abstufungen ---- */

export interface UiColorPaletteEntry {
  /** Stabiler Name der Variable, z.B. 'pri' — kommt in `pick-palette` zurück. */
  key: string
  label: string
  /** Basisfarbe (#rrggbb). */
  value: string
  /** Stufen in %, Default [100, 75, 50, 25]; false = keine Abstufungen. */
  tints?: number[] | false
}
export interface UiColorPalettePick { key: string; label: string; level: number; value: string }

export const UI_COLOR_DEFAULT_TINTS = [100, 75, 50, 25]

/** Mischt `fg` mit Anteil `t` (0..1) über `bg` → opakes `#RRGGBB`. null bei ungültiger Farbe. */
export function blendHex(fg: string, bg: string, t: number): string | null {
  const f = parseColor(fg), b = parseColor(bg)
  if (!f || !b) return null
  const k = clampNum(t, 0, 1)
  const mix = (x: number, y: number) => x * k + y * (1 - k)
  return rgbaToHex({ r: mix(f.r, b.r), g: mix(f.g, b.g), b: mix(f.b, b.b), a: 1 })
}

/**
 * Abstufung einer Basisfarbe. 100 = Basis. < 100: mit `alpha` → `#RRGGBBAA` (Deckkraft = Stufe/100),
 * ohne → opak über `backdrop` (Default Weiss) gemischt. null bei ungültiger Basis.
 */
export function uiTint(hex: string, level: number, opts: { alpha?: boolean; backdrop?: string } = {}): string | null {
  const p = parseColor(hex)
  if (!p) return null
  const lv = clampNum(level, 0, 100)
  if (lv >= 100) return rgbaToHex(p, !!opts.alpha && p.a < 1)
  if (opts.alpha) return rgbaToHex({ ...p, a: p.a * (lv / 100) }, true)
  return blendHex(rgbaToHex(p), opts.backdrop || '#ffffff', lv / 100)
}

/** Relative Luminanz nach WCAG 2.x aus 0–255-Kanälen (sRGB, Schwelle 0.03928). Einzige Stelle der Rechnung im Kit. */
export function uiRelLuminance(r: number, g: number, b: number): number {
  const lin = (v: number) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

/** WCAG-Kontrastverhältnis zweier Luminanzen (Reihenfolge egal): (hell + 0.05) / (dunkel + 0.05). */
export function uiContrastRatio(la: number, lb: number): number {
  const [x, y] = [la, lb].sort((m, n) => n - m) as [number, number]
  return (x + 0.05) / (y + 0.05)
}
