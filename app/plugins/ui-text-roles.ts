// Übernimmt die Text-Rollen-Zuordnung des Tools (`app.config.ts` → `uiTextRoles`) für Server- und Client-Rendern.
// `enforce: 'pre'`: vor allem anderen, damit schon der erste gerenderte Baustein die richtigen Klassen trägt.
import { setUiTextRoles } from '../utils/uiTextRoles'

export default defineNuxtPlugin({
  name: 'ui-text-roles',
  enforce: 'pre',
  setup() {
    setUiTextRoles((useAppConfig() as { uiTextRoles?: Record<string, unknown> }).uiTextRoles)
  },
})
