/**
 * Microsoft Entra ID sign-in through Azure Container Apps built-in
 * authentication ("Easy Auth").
 *
 * The platform authenticates the request before it reaches the container and
 * passes the identity in the `x-ms-client-principal` header: base64-encoded
 * JSON with the token claims. The platform strips any client-supplied copy of
 * that header, which is the only reason it can be trusted, and only when
 * ingress is restricted to the platform (see infra/main.bicep). The header is
 * therefore read exclusively when AUTH_MODE=entra.
 */

export interface EntraPrincipal {
  email: string
  name: string | null
}

interface RawPrincipal {
  claims?: { typ?: unknown; val?: unknown }[]
}

const EMAIL_CLAIMS = [
  'preferred_username',
  'email',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
  'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/upn',
]

export function parseEntraPrincipal(header: string | undefined | null): EntraPrincipal | null {
  if (!header) return null
  let raw: RawPrincipal
  try {
    raw = JSON.parse(Buffer.from(header, 'base64').toString('utf8')) as RawPrincipal
  } catch {
    return null
  }
  if (!raw || !Array.isArray(raw.claims)) return null

  const claim = (type: string): string | null => {
    const hit = raw.claims!.find((c) => c.typ === type)
    return typeof hit?.val === 'string' && hit.val.trim() ? hit.val.trim() : null
  }

  let email: string | null = null
  for (const type of EMAIL_CLAIMS) {
    email = claim(type)
    if (email) break
  }
  if (!email || !email.includes('@')) return null

  return { email: email.toLowerCase(), name: claim('name') }
}
