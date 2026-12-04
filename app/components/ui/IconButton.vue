<!-- @kit gruppe="Inputs / Button" zweck="Knopf nur mit Icon (Aktion oder Link über to/href), z.B. in Top-Bar, Zeilen, Toolbars." statt="Knopf mit Text → UiButton; Kopieren → UiCopyButton" beispiel="<UiIconButton icon='trash' tone='error' title='Löschen' @click='remove' />" -->
<template>
  <component
    :is="tag"
    :type="tag === 'button' ? 'button' : undefined"
    :to="linkTo"
    :href="linkHref"
    class="ui-icon-button" :class="['icon-btn', size === 'touch' && 'touch', toneClass, toneModifier]"
    :disabled="tag === 'button' ? disabled : undefined"
    v-tooltip="title"
    :aria-label="ariaLabel"
    v-bind="$attrs"
  >
    <UiIcon :name="icon" :size="iconSize" />
  </component>
</template>

<script setup lang="ts">
// Icon-only Aktion. `to`/`href` machen daraus einen Navigations-Link (gleiches
// Link-Regel wie `UiSidebarLink`/`UiAppRailLink`, composables/useUiLinkTag.ts) statt eines
// Klick-Handlers — für Top-Bar-Icon-Cluster, die auf Seiten verlinken.
import { computed, useAttrs } from 'vue'
import { useUiLinkTag } from '../../composables/useUiLinkTag'
import { uiTone } from '../../utils/uiVariants'
import type { UiSize } from '../../utils/uiVariants'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  icon: string
  /** Farbe: `neutral` (Default), `primary`, `error`. @deprecated `default` — nutze 'neutral'; `danger` — nutze 'error' (rendern gleich). */
  tone?: 'neutral' | 'primary' | 'error' | 'default' | 'danger'
  /** Tooltip; dient auch als Beschriftung für Screenreader, wenn `label`/`aria-label` fehlen. */
  title?: string
  /** Beschriftung für Screenreader ohne Tooltip (Vorrang: `aria-label` → `label` → `title`). */
  label?: string
  disabled?: boolean
  to?: string | Record<string, unknown>
  href?: string
  /** `touch` = Tablet/Kasse (60px Trefferfläche). Default `md`.
      `sm`/`lg` sind OHNE WIRKUNG, bewusst (eine Icon-Knopfgrösse überall); sie bleiben nur gültig, damit alte Aufrufer nicht brechen. */
  size?: UiSize
}>(), {
  size: 'md',
  tone: 'neutral',
  disabled: false,
})

const attrs = useAttrs()

// Soll-Werte auf die bestehenden Klassen: `error` → `tone-danger`, `neutral`/`default` → keine Klasse.
const toneClass = computed(() => {
  const t = props.tone === 'error' ? 'danger' : props.tone
  return t === 'default' || t === 'neutral' ? false : `tone-${t}`
})

// Vertrags-Klasse `ui-icon-button--<ton>` zusätzlich (die `tone-*`-Klasse bleibt für bestehendes CSS).
const toneModifier = computed(() => (props.tone === 'default' || props.tone === 'neutral' ? false : `ui-icon-button--${uiTone(props.tone)}`))

// Ohne Beschriftung ist ein Icon-Knopf für Screenreader stumm.
const ariaLabel = computed(() => (attrs['aria-label'] as string | undefined) || props.label || props.title || undefined)
// Dev-Hinweis (Nuxt: import.meta.dev, Vite/Tests: import.meta.env.DEV).
if ((import.meta.dev || import.meta.env?.DEV) && !ariaLabel.value) {
  console.warn(`[UiIconButton] Icon-Knopf «${props.icon}» ohne Beschriftung: bitte \`label\`, \`title\` oder \`aria-label\` setzen (sonst für Screenreader stumm).`)
}
// Link oder Knopf mit den UiButton-Regeln für `href` (composables/useUiLinkTag.ts).
const { tag, internalHref, anchorHref } = useUiLinkTag(() => ({ to: props.to, href: props.href, download: 'download' in attrs }), { routeInternalHref: true })
const linkTo = computed(() => props.to || (internalHref.value ? props.href : undefined))
const linkHref = computed(() => (internalHref.value ? undefined : anchorHref.value))
// Eine Icon-Knopfgrösse — Ausnahme `size="touch"`, siehe Button.vue.
const iconSize = computed(() => (props.size === 'touch' ? 28 : 14))
</script>
