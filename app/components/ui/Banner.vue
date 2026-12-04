<!-- @kit gruppe="Anzeige / Hinweise" zweck="Hinweis-Streifen mit Ton (Info/Warnung/Fehler/Erfolg), Icon, Aktion und optional schliessbar." statt="Kurze Erklärung am Feld → UiInputInfo; Fehlerzeile unter Formular → UiInlineError; vorübergehende Meldung → useUiToast()." beispiel="<UiBanner tone='warning' title='Zahlung offen' body='Die Rechnung ist überfällig.' dismissible />" -->
<template>
  <div class="ui-banner" :class="[`tone-${toneKey}`, `ui-banner--${toneKey}`]" role="status">
    <UiIcon :name="resolvedIcon" :size="16" class="banner-icon" />
    <div class="banner-body">
      <strong v-if="title" class="banner-title" :class="uiText('body-strong')">{{ title }}</strong>
      <div v-if="$slots.default || body" class="banner-text" :class="uiText('small')"><slot>{{ body }}</slot></div>
    </div>
    <div v-if="$slots.actions" class="banner-actions"><slot name="actions" /></div>
    <button v-if="dismissible" class="banner-dismiss" type="button" aria-label="Schliessen" @click="emit('dismiss')">
      <UiIcon name="x" :size="13" />
    </button>
  </div>
</template>

<script setup lang="ts">
// Info-/Warn-Streifen mit Ton + Icon + optionaler Aktion/Dismiss.
import { computed } from 'vue'
import type { UiTone } from '../../utils/uiVariants'
import { uiText } from '../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  /** Farbe (`UiTone`). `danger` ist @deprecated — nutze 'error' (rendert gleich). */
  tone: UiTone | 'danger'
  title?: string
  body?: string
  dismissible?: boolean
  icon?: string
}>(), { dismissible: false })

const emit = defineEmits<{ dismiss: [] }>()

const defaultIcons: Record<string, string> = {
  success: 'check-circle',
  warning: 'alert-triangle',
  error: 'x-circle',
  info: 'info',
  neutral: 'info',
  primary: 'info',
}
// Alias `danger` → bestehende Klasse `tone-error`; alle anderen Werte unverändert.
const toneKey = computed(() => (props.tone === 'danger' ? 'error' : props.tone))
const resolvedIcon = computed(() => props.icon || defaultIcons[toneKey.value] || 'info')
</script>

<style scoped>
.ui-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--space-s);
  padding: 14px var(--space-m);
  border-radius: var(--radius-l);
  border: 1px solid var(--neu-25);
  border-left-width: 3px;
  background: var(--sur);
}
.banner-icon { flex-shrink: 0; margin-top: 2px; }
.banner-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-xxs); }
.banner-title { color: var(--neu); }
.banner-text { color: var(--neu); }
.banner-actions { display: flex; align-items: center; gap: var(--space-xs); flex-shrink: 0; }
.banner-dismiss {
  width: 26px; height: 26px;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--neu);
  display: inline-flex; align-items: center; justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}
.banner-dismiss:hover { color: var(--neu); background: var(--fill-hover); }

.tone-success { border-left-color: var(--success); background: var(--success-25); }
.tone-success .banner-icon { color: var(--success); }
.tone-warning { border-left-color: var(--warning); background: var(--warning-25); }
.tone-warning .banner-icon { color: var(--warning); }
.tone-error { border-left-color: var(--error); background: var(--error-25); }
.tone-error .banner-icon { color: var(--error); }
.tone-info { border-left-color: var(--info); background: var(--info-25); }
.tone-info .banner-icon { color: var(--info); }
.tone-primary { border-left-color: var(--pri); background: var(--pri-25); }
.tone-primary .banner-icon { color: var(--pri); }
.tone-neutral { border-left-color: var(--neu-25); background: var(--sur); }
.tone-neutral .banner-icon { color: var(--neu); }
</style>
