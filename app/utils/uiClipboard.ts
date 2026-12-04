// ui-kit util — gesynct nach app/utils/uiClipboard.ts (NICHT im Tool editieren).
/**
 * Text in die Zwischenablage kopieren, mit Legacy-Fallback.
 * `navigator.clipboard` existiert nur im Secure Context (HTTPS/localhost) — über
 * reines HTTP (LAN/VPN) ist es undefined; dann greift der textarea+execCommand-
 * Pfad. Wirft wenn beide Wege scheitern (wie navigator.clipboard.writeText).
 */
export async function copyText(text: string): Promise<void> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return
    }
  } catch {
    // Secure-Context-API verweigert (Permissions/Focus) → Legacy-Pfad
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try {
    if (!document.execCommand('copy')) throw new Error('copy failed')
  } finally {
    ta.remove()
  }
}
