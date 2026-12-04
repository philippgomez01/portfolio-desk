# Security

The application holds the kind of data a family office is trusted with: who owns what, and where. This document states what is protected, how, and what is not yet done.

## What is protected

1. **Client portfolio data**: positions, values, custodians.
2. **Client identity**: the link between a family and its portfolio.
3. **The record of who looked at what.**

## Threats and controls

| Threat | Control | Where |
|---|---|---|
| An advisor reads a client that is not theirs | One authorisation rule, applied on the server in every client route. Forbidden and unknown clients both return 404, so client ids cannot be probed. Denied attempts are audited. | `server/utils/access.ts` |
| The UI is bypassed and the API is called directly | The UI performs no authorisation. Route middleware in the browser is convenience only; every API route resolves the session and checks scope itself. | `server/api/**` |
| A stolen database dump is used to hijack sessions | Session tokens are 256 random bits; only their SHA-256 hash is stored. | `server/utils/auth.ts` |
| Session cookie theft or fixation | `HttpOnly`, `SameSite=Strict`, `Secure` and the `__Host-` prefix in production; 12-hour lifetime; server-side revocation on sign-out. | `server/utils/auth.ts` |
| Cross-site request forgery | `SameSite=Strict` session cookie, and state-changing routes accept JSON only. | `server/utils/auth.ts` |
| Password guessing | bcrypt (cost 12), rate limit on sign-in, identical response and timing for unknown and known accounts. In Azure there are no passwords: sign-in is Entra ID. | `server/api/auth/login.post.ts` |
| SQL injection | No string-built SQL. Every query uses bound parameters (tagged templates). | `server/utils/queries.ts` |
| Malformed or oversized input | Every request body is validated with Zod before a handler sees it. | `server/utils/http.ts` |
| Someone alters or deletes audit entries | A trigger rejects `UPDATE`, `DELETE` and `TRUNCATE` on `audit_log`. The rule lives in the database, so an application bug or a leaked application credential cannot bypass it. | `prisma/migrations/…/migration.sql` |
| The audit log itself leaks data | Entries record the action and the entity, never portfolio figures, question text or answers. | `server/utils/audit.ts` |
| Client identity reaches an AI provider | Only the pseudonymous client code is part of the facts and prompts. The family name is never selected for them. | `server/utils/report/facts.ts` |
| A model invents a figure in a client report | Figures are computed in SQL first. The number guard rejects any narrative containing a number that is not in the facts, and requires a data-quality note when findings exist. Failed reports are stored flagged. | `server/utils/report/guard.ts` |
| One person writes and releases a client report alone | A report starts as a draft. Approval needs a second user; constraints reject a reviewer who is the author and an approval of a report that failed the number guard, and a trigger makes a reviewed report immutable and undeletable. The PDF of an unapproved report carries a draft watermark, and every PDF prints a SHA-256 fingerprint of its facts and text. | `prisma/migrations/…_risk_stress_review_rules/migration.sql`, `server/api/reports/[id]/review.post.ts` |
| A custody file is malformed, oversized or crafted | Size and row limits, a strict CSV parser that reports and never guesses, every row matched to the instrument master by ISIN with currency checked. Advisors can load files only for accounts of their own clients; auditors cannot load at all. The file's SHA-256 is stored with the batch; its content and figures are not written to the audit log. | `server/utils/custody/`, `server/api/clients/[id]/imports.post.ts` |
| A model's stress explanation states a figure that is not in the result | The explanation goes through the same number guard as the report and falls back to the template when it fails. | `server/utils/stress/explain.ts` |
| Prompt injection makes the assistant read other data | The model has no SQL access. It can call four fixed queries; the client and valuation date are bound by the server after the access check. The worst case is data the user could already see. | `server/utils/ai/ask.ts` |
| Secrets in the repository or in app settings | `.env` is ignored. In Azure, secrets live in Key Vault and are read through a managed identity that has the Secrets User role and nothing more. Deployment uses OIDC, so no cloud credential is stored in GitHub. | `infra/main.bicep`, `.github/workflows/deploy.yml` |
| Portfolio data cached by a browser or proxy | `Cache-Control: no-store` on every API response. | `nuxt.config.ts` |
| Clickjacking, content sniffing, referrer leaks | `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, and a content security policy limited to same-origin. | `nuxt.config.ts` |
| Data leaves Switzerland | All Azure resources are created in one region, Switzerland North by default, with geo-redundant backup disabled. | `infra/main.bicep` |

## Sign-in on Azure

In Azure the container never handles credentials. Container Apps built-in authentication validates the Entra ID sign-in in front of the container and passes the verified identity in the `x-ms-client-principal` header, removing any copy of that header sent by a client.

Two consequences are deliberate:

- The header is read only when `AUTH_MODE=entra`. In local mode it is ignored, so it cannot be spoofed against a development instance.
- Entra ID answers "who is this"; the application still answers "what may they see". A valid tenant account without a row in `app_user` gets nothing.

## Known gaps

Stated plainly, in the order I would close them:

1. **Database network exposure.** The PostgreSQL server accepts connections from Azure services over TLS. It should sit behind a private endpoint in a virtual network shared with the Container Apps environment.
2. **Database credentials.** The application connects with the server administrator. It should use Entra authentication with the managed identity and a role limited to this schema, with a separate read-only role for reporting queries.
3. **Rate limiting is per instance**, held in memory. It needs to move to the database or the ingress before the application runs more than one replica.
4. **Content security policy allows inline scripts and styles**, which the framework currently needs. Nonce-based CSP would remove that.
5. **No row-level security in Postgres.** Scope is enforced in one server-side function. Row-level security would add a second, independent layer.
6. **AI provider data handling.** Portfolio figures (without names) are sent to the provider when an API key is set. For production this needs a provider and region decision made with compliance, or a model hosted inside the tenant.
7. **No dependency or secret scanning in CI** yet.

## Reporting a problem

Please open a private security advisory on the repository rather than a public issue.
