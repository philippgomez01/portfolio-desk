<!-- @kit gruppe="Inputs / Button" zweck="Standard-Button (Text, optional Icon) bzw. Link-Button; Varianten, Grössen, Laden-Zustand." statt="Nur Icon → UiIconButton; Kopieren in Zwischenablage → UiCopyButton; Wahl zwischen Optionen → UiInputSegmentedPicker." beispiel="<UiButton variant='primary' icon='plus' :loading='busy' @click='save'>Speichern</UiButton>" -->
<template>
  <component
    :is="tag"
    :to="to ?? (internalHref ? href : undefined)"
    :href="internalHref ? undefined : anchorHref"
    :type="isButton ? type : undefined"
    :disabled="isButton ? (disabled || loading) : undefined"
    :aria-disabled="!isButton && (disabled || loading) ? true : undefined"
    class="ui-button" :class="classes"
    v-tooltip="$attrs.title"
    v-bind="$attrs"
  >
    <UiSpinner v-if="loading" class="spinner" size="sm" tone="inherit" aria-hidden="true" />
    <UiIcon v-else-if="icon" :name="icon" :size="iconSize" />
    <span v-if="$slots.default" class="btn-text-label"><slot /></span>
    <UiIcon v-if="iconRight && !loading" :name="iconRight" :size="iconSize" />
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useUiLinkTag } from '../../composables/useUiLinkTag'
import type { UiButtonVariant, UiSize } from '../../utils/uiVariants'
import { uiText } from '../../utils/uiTextRoles'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** Form/Farbe des Knopfs. `error` = roter Knopf; @deprecated `danger` — nutze 'error' (rendert gleich, Klasse `btn-danger`). */
  variant?: UiButtonVariant
  icon?: string
  iconRight?: string
  loading?: boolean
  disabled?: boolean
  block?: boolean
  type?: 'button' | 'submit'
  /** NuxtLink destination — renders as <NuxtLink> */
  to?: string | Record<string, unknown>
  /** External/anchor href — renders as <a> */
  href?: string
  /** Opt-in: weicher Primär-Schein (nur `variant="primary"`, nicht bei disabled/loading). */
  glow?: boolean
  /** `touch` = Tablet/Kasse: Höhe ≥ 60px, Schrift 24px, grosses Icon. Default `md` = unverändert.
      `sm`/`lg` sind OHNE WIRKUNG, bewusst (eine Knopfhöhe überall); sie bleiben nur gültig, weil viele Aufrufer sie mitgeben. */
  size?: UiSize
}>(), {
  size: 'md',
  glow: false,
  variant: 'primary',
  loading: false,
  disabled: false,
  block: false,
  type: 'button',
})

// Link oder Knopf mit den UiButton-Sonderregeln (interne href über den Router, /api/* als <a> mit baseURL +
// Tab-Konto-Pin) — Begründung und Fälle: composables/useUiLinkTag.ts.
const { tag, isButton, internalHref, anchorHref } = useUiLinkTag(() => ({ to: props.to, href: props.href }), { routeInternalHref: true })

const classes = computed(() => [
  'btn',
  `btn-${props.variant === 'error' ? 'danger' : props.variant}`, // Soll-Wert `error` → bestehende Klasse
  uiText(props.size === 'touch' ? 'touch' : 'button'), // Text-Rolle (Tool ordnet sie einer Stufe zu)
  props.size === 'touch' && 'btn-touch',
  props.block && 'btn-block',
  props.glow && props.variant === 'primary' && 'btn-glow',
  props.loading && 'is-loading',
  (props.disabled || props.loading) && !isButton.value && 'is-disabled',
])

// Eine Knopfgrösse überall — die einzige Ausnahme ist `size="touch"` (Tablet/Kasse, Token-gesteuert
// über --ctl-touch/--font-size-touch). Kein freies sm/lg: lokale CSS-Kollisionen auf
// .btn-sm/.btn-lg haben früher die Höhe still verschoben.
const iconSize = computed(() => (props.size === 'touch' ? 24 : 13))
</script>

<style scoped>
.spinner { flex-shrink: 0; }
.btn-glow { box-shadow: 0 4px 14px var(--pri-25); }
.btn-glow:hover:not(:disabled):not(.is-disabled) { box-shadow: 0 6px 18px var(--pri-50); }
.btn-glow:disabled, .btn-glow.is-disabled, .btn-glow.is-loading { box-shadow: none; }
.is-loading { cursor: wait; opacity: 0.85; }
.is-disabled { pointer-events: none; opacity: 0.5; }
</style>
