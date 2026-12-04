<!-- @kit gruppe="Anzeige / Badges/Status" zweck="Status-Pille bzw. Chip mit Text, Icon oder Logo; optional klickbar oder entfernbar." statt="Nur Farbpunkt → UiStatusDot; Zähler → UiCountBadge; Eingabe von Chips → UiChipInput" beispiel="<UiPill tone='success' dot>Bezahlt</UiPill>" -->
<template>
  <span class="ui-pill pill" :class="[size === 'sm' ? uiText('hint') : uiText('meta'), color ? 'pill-custom' : `pill-${toneKey}`, !color && `ui-pill--${uiTone(tone)}`, { 'ui-pill--sm': size === 'sm', 'pill-sm': size === 'sm', 'pill-dot': dot, 'pill-pulse': pulse, 'is-clickable': clickable, 'is-removable': removable, 'is-disabled': disabled }]" :style="colorStyle" v-bind="rootAttrs">
    <!-- Klickbar (`to` | `href` | @click): Inhalt steckt in Link/Knopf, das × bleibt daneben (kein <button> im <a>). Sonst unverändert ein reines <span>. -->
    <component :is="tag" v-if="clickable" v-bind="bodyAttrs" class="pill-body">
      <UiIcon v-if="icon" :name="icon" :size="size === 'sm' ? 11 : 12" />
      <slot />
    </component>
    <template v-else>
      <UiIcon v-if="icon" :name="icon" :size="size === 'sm' ? 11 : 12" />
      <slot />
    </template>
    <button v-if="removable" type="button" class="pill-x" :disabled="disabled || undefined" :aria-label="removeLabel" :title="removeLabel" @click.stop="emit('remove')">
      <UiIcon name="x" :size="size === 'sm' ? 10 : 11" />
    </button>
  </span>
</template>

<script setup lang="ts">
// Pill/Chip: Status-Pille UND beliebiger Chip. Inhalt = Default-Slot (Logo, Text, Link — alles erlaubt).
// `to` (NuxtLink) | `href` (<a>) | @click (<button>) machen ihn klickbar; `removable` blendet ein × ein (Event `remove`).
import { computed, useAttrs } from 'vue'
import { useUiLinkTag } from '../../composables/useUiLinkTag'
import { uiTone } from '../../utils/uiVariants'
import type { UiTone } from '../../utils/uiVariants'
import { uiText } from '../../utils/uiTextRoles'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** Farbe (`UiTone`) bzw. `outline` (Rahmen ohne Fläche). @deprecated `danger` — nutze 'error'; `muted` — nutze 'neutral' (beide rendern wie bisher). */
  tone?: UiTone | 'outline' | 'danger' | 'muted'
  size?: 'sm' | 'md'
  dot?: boolean
  /** animiert den Dot (laufender Prozess); impliziert dot */
  pulse?: boolean
  icon?: string
  /** Beliebige CSS-Farbe/Var (z.B. CSS-Variable `--ticket-new`): Text/Dot in dieser Farbe, Hintergrund 12 % davon. Ersetzt `tone`. */
  color?: string
  /** Router-Ziel: Inhalt wird ein NuxtLink */
  to?: string | Record<string, unknown>
  /** Externer Link: Inhalt wird ein <a> */
  href?: string
  target?: string
  /** × am Ende; Klick emittiert `remove` (Pille selbst bleibt unberührt) */
  removable?: boolean
  removeLabel?: string
  disabled?: boolean
}>(), {
  tone: 'neutral',
  size: 'md',
  dot: false,
  pulse: false,
  removable: false,
  removeLabel: 'Entfernen',
  disabled: false,
})

const emit = defineEmits<{ remove: [] }>()

const attrs = useAttrs()

// Soll-Wert `error` nutzt die bestehende Klasse `pill-danger`; alte Werte behalten ihre Klasse exakt.
const toneKey = computed(() => (props.tone === 'error' ? 'danger' : props.tone))

const colorStyle = computed(() => props.color
  ? { color: props.color, background: `color-mix(in srgb, ${props.color} 12%, transparent)` } // ui-kit: ok — Datenfarbe (Prop color)
  : undefined)

const clickable = computed(() => !!props.to || !!props.href || !!attrs.onClick)
const { tag, internalHref, anchorHref } = useUiLinkTag(() => ({ to: props.to, href: props.href }), { routeInternalHref: true }) // composables/useUiLinkTag.ts
// Klick-Handler gehören an Link/Knopf, alles andere (class, style, data-*, aria-*) an die Pille.
const rootAttrs = computed(() => {
  const { onClick: _c, ...rest } = attrs as Record<string, unknown>
  return clickable.value ? rest : attrs
})
const bodyAttrs = computed(() => {
  const o: Record<string, unknown> = {}
  if (props.to) o.to = props.to
  else if (props.href) { if (internalHref.value) o.to = props.href; else o.href = anchorHref.value; if (props.target) { o.target = props.target; if (props.target === '_blank') o.rel = 'noopener noreferrer' } }
  else { o.type = 'button'; o.disabled = props.disabled || undefined }
  if (attrs.onClick) o.onClick = attrs.onClick
  if (props.disabled && tag.value !== 'button') o['aria-disabled'] = true
  return o
})
</script>
