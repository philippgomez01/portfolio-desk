<!-- @kit gruppe="Layout / Karten/Kacheln" zweck="Klickbare Kachel oder Auswahl-Karte (Radio/Checkbox-Karte, Bild, Icon, Listen-Wahl)." statt="Zeile mit Aktionen → UiRowCard; Block mit Inhalt → UiCard; verschiebbare Kachel → UiDragTile" beispiel="<UiTile title='Basis' description='Für den Start' indicator='radio' :selected='plan === `basis`' @click='plan = `basis`' />" -->
<template>
  <component
    :is="tag"
    v-bind="linkAttrs"
    class="ui-tile"
    :class="[
      `ui-tile--${layout}`,
      size === 'touch' && 'ui-tile--touch',
      {
        'is-selected': selected,
        'is-disabled': disabled,
        'is-clickable': clickable,
        'has-indicator': indicator !== 'none',
      },
    ]"
  >
    <!-- Native Eingabe (Radio-/Checkbox-Karte): unsichtbar über der Kachel, Tastatur/Fokus bleiben nativ. -->
    <slot name="control" />

    <span v-if="indicator !== 'none'" class="ui-tile-ind" :class="`ui-tile-ind--${indicator}`" aria-hidden="true">
      <UiIcon v-if="indicator === 'check' && selected" name="check" :size="size === 'touch' ? 16 : 11" />
    </span>

    <span v-if="$slots.preview || image" class="ui-tile-preview">
      <slot name="preview"><img :src="image" :alt="imageAlt ?? ''" loading="lazy" /></slot>
    </span>
    <span v-else-if="$slots.icon || icon" class="ui-tile-icon">
      <slot name="icon"><UiIcon :name="icon!" :size="size === 'touch' ? 28 : 18" /></slot>
    </span>

    <span class="ui-tile-main">
      <span v-if="title || $slots.title || badge !== undefined" class="ui-tile-head">
        <span class="ui-tile-title" :class="(size === 'touch') ? uiText('touch') : uiText('body-strong')"><slot name="title">{{ title }}</slot></span>
        <span v-if="badge !== undefined && badge !== null && badge !== ''" class="ui-tile-badge" :class="uiText('hint')">{{ badge }}</span>
      </span>
      <span v-if="description || $slots.description" class="ui-tile-desc" :class="(size === 'touch') ? uiText('lead') : uiText('meta')"><slot name="description">{{ description }}</slot></span>
      <span v-if="$slots.default" class="ui-tile-body"><slot /></span>
    </span>

    <span v-if="(meta !== undefined && meta !== null && meta !== '') || $slots.meta" class="ui-tile-meta" :class="(size === 'touch') ? uiText('intro') : uiText('meta')"><slot name="meta">{{ meta }}</slot></span>
    <span v-if="$slots.actions" class="ui-tile-actions" @click.stop @keydown.stop><slot name="actions" /></span>
  </component>
</template>

<script setup lang="ts">
// Klickbare Kachel / Auswahl-Karte (ein Look für: Radio-/Checkbox-Karte, Framework-Kachel, Listen-Wahl mit Artikelzahl,
// Zeile als Link, Bild-Picker). `UiInputRadioGroup variant="card"` und `UiInputCheckbox variant="card"` rendern dieselbe Kachel
// mit nativer Eingabe im `#control`-Slot. Kein eigener Zustand: `selected` kommt vom Aufrufer.
import { computed, resolveComponent, useAttrs } from 'vue'
import { uiText } from '../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  title?: string
  description?: string
  /** Zähler / Zusatz rechts (z.B. «12 Artikel») */
  meta?: string | number
  /** Kleiner Zähler-Chip neben dem Titel */
  badge?: string | number
  /** Vorschaubild (oder Slot `#preview`) */
  image?: string
  imageAlt?: string
  /** Kit-Icon (oder Slot `#icon`) */
  icon?: string
  selected?: boolean
  disabled?: boolean
  /** `radio` = Kreis, `check` = Kästchen oben rechts; `none` = nur Rahmen/Tönung */
  indicator?: 'none' | 'radio' | 'check'
  /** `row` = Vorschau links, Text rechts · `column` = Vorschau oben (Bild-Kacheln) */
  layout?: 'row' | 'column'
  /** `touch` = Tablet/Kasse: ≥60px hoch, 24px-Titel */
  size?: 'md' | 'touch'
  /** Tag erzwingen (Default: `to` → NuxtLink, `href` → a, Klick-Handler → button, sonst div) */
  as?: 'button' | 'label' | 'div' | 'a'
  to?: string | Record<string, unknown>
  href?: string
}>(), {
  selected: false,
  disabled: false,
  indicator: 'none',
  layout: 'row',
  size: 'md',
})

const attrs = useAttrs()
const NuxtLink = resolveComponent('NuxtLink')

const tag = computed(() => {
  if (props.as) return props.as
  if (props.to) return NuxtLink
  if (props.href) return 'a'
  return attrs.onClick ? 'button' : 'div'
})
const clickable = computed(() => !!props.to || !!props.href || !!attrs.onClick || props.as === 'label' || props.as === 'button')
const linkAttrs = computed(() => {
  const t = tag.value
  const o: Record<string, unknown> = {}
  if (props.to) o.to = props.to
  else if (props.href) o.href = props.href
  if (t === 'button') { o.type = 'button'; o.disabled = props.disabled || undefined }
  else if (props.disabled) o['aria-disabled'] = true
  if (props.selected && (t === 'button' || t === 'div')) o['aria-pressed'] = true
  return o
})
</script>

<style scoped>
.ui-tile {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-s);
  padding: var(--space-s) var(--space-m);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-m);
  background: var(--sur);
  color: var(--neu);
  text-align: left;
  font: inherit;
  text-decoration: none;
  min-width: 0;
  box-sizing: border-box;
  transition: border-color 120ms, background 120ms, box-shadow 120ms, transform 120ms;
}
.ui-tile.is-clickable { cursor: pointer; user-select: none; -webkit-user-select: none; }
.ui-tile.is-clickable:hover:not(.is-disabled) { border-color: color-mix(in srgb, var(--pri) 50%, var(--neu-25)); }
.ui-tile.is-clickable:active:not(.is-disabled) { transform: scale(.985); }
.ui-tile:focus-visible, .ui-tile:focus-within:has(input:focus-visible) {
  outline: none;
  border-color: var(--color-focus, var(--pri));
  box-shadow: var(--focus-ring-input, var(--focus-ring));
}
.ui-tile.is-selected { border-color: var(--pri); background: var(--pri-25); }
.ui-tile.is-disabled { opacity: 0.55; cursor: not-allowed; pointer-events: none; }

.ui-tile--column { flex-direction: column; align-items: stretch; padding: var(--space-xs); gap: var(--space-xs); }
.ui-tile--column .ui-tile-preview { width: 100%; aspect-ratio: 4 / 3; }
.ui-tile--column .ui-tile-meta { align-self: flex-start; }

/* Unsichtbare native Eingabe über der ganzen Kachel (Slot #control) */
.ui-tile :slotted(input) { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }

.ui-tile-ind {
  position: absolute; top: var(--space-xs); right: var(--space-m);
  width: 18px; height: 18px; flex-shrink: 0;
  border: 1.5px solid var(--check-border-color, color-mix(in srgb, var(--neu) 50%, var(--sur)));
  background: var(--sur);
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--sur);
  transition: background 120ms, border-color 120ms;
}
.ui-tile-ind--radio { border-radius: 50%; }
.ui-tile-ind--check { border-radius: var(--radius-s); }
.ui-tile.is-selected .ui-tile-ind { border-color: var(--pri); background: var(--pri); }
.ui-tile.is-selected .ui-tile-ind--radio::after { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--sur); }
.ui-tile--row.has-indicator { padding-right: calc(var(--space-m) + 26px); }
.ui-tile--column.has-indicator .ui-tile-ind { top: var(--space-m); right: var(--space-m); }

.ui-tile-preview {
  flex-shrink: 0; width: 56px; height: 56px;
  border-radius: var(--radius-s);
  background: var(--fill-muted);
  overflow: hidden;
  display: flex; align-items: center; justify-content: center;
}
.ui-tile-preview :slotted(img), .ui-tile-preview img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ui-tile-icon {
  flex-shrink: 0; width: 38px; height: 38px;
  border-radius: var(--radius-m);
  background: var(--pri-25); color: var(--pri);
  display: flex; align-items: center; justify-content: center;
}
.ui-tile.is-selected .ui-tile-icon { background: var(--pri); color: var(--sur); }

.ui-tile-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: var(--space-xxxs); }
.ui-tile-head { display: flex; align-items: center; gap: var(--spacing-xs); min-width: 0; }
.ui-tile-title {
  font-family: var(--font-heading);
  color: var(--neu);
  overflow: hidden; text-overflow: ellipsis;
}
.ui-tile-desc { color: var(--neu); }
.ui-tile-body { margin-top: var(--spacing-xs); }
.ui-tile-badge {
  flex-shrink: 0;
  min-width: 20px; padding: 0 var(--spacing-xs); height: 20px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: var(--radius-pill);
  background: var(--pri-25); color: var(--neu);
}
.ui-tile-meta { flex-shrink: 0; color: var(--neu); white-space: nowrap; }
.ui-tile-actions { flex-shrink: 0; display: flex; gap: var(--spacing-xs); }

/* Touch/Kasse */
.ui-tile--touch { min-height: var(--ctl-touch); padding: var(--space-m) var(--spacing-md2); gap: var(--space-m); }
.ui-tile--touch .ui-tile-preview { width: 80px; height: 80px; }
.ui-tile--touch .ui-tile-ind { width: 28px; height: 28px; }
.ui-tile--touch.ui-tile--row.has-indicator { padding-right: calc(var(--spacing-md2) + 40px); }
</style>
