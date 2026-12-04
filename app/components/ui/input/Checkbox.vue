<!-- @kit gruppe="Inputs / Checkbox" zweck="Einzelne Ja/Nein-Auswahl mit Label; variant card als wählbare Kachel." statt="Wirkt sofort (Ein/Aus) → UiInputSwitch; mehrere Werte als Pillen → UiInputSegmentedPicker chips multiple" beispiel="<UiInputCheckbox v-model='agreed'>Ich stimme zu</UiInputCheckbox>" -->
<template>
  <UiTile
    v-if="variant === 'card'"
    as="label"
    indicator="check"
    :layout="image || $slots.preview ? cardLayout : 'row'"
    :size="size"
    :description="description ?? hint"
    :meta="meta"
    :badge="badge"
    :image="image"
    :icon="icon"
    :selected="!!isChecked"
    :disabled="disabled"
  >
    <template #control>
      <input type="checkbox" :checked="!!isChecked" :disabled="disabled" @change="onChange" />
    </template>
    <template #title><slot /><UiInputInfo :info="info" /></template>
    <template v-if="$slots.preview" #preview><slot name="preview" /></template>
    <template v-if="$slots.hint" #description><slot name="hint" /></template>
    <template v-if="$slots.body" #default><slot name="body" /></template>
  </UiTile>
  <label v-else class="check" :class="[uiText('small'), { 'check-disabled': disabled, 'fr-row': isRow }]">
    <input
      ref="inputRef"
      type="checkbox"
      :checked="isChecked"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="check-box" :class="{ 'check-box-on': isChecked || indeterminate }">
      <UiIcon v-if="indeterminate" name="minus" :size="11" />
      <UiIcon v-else-if="isChecked" name="check" :size="11" />
    </span>
    <span class="check-label">
      <span class="check-title" :class="uiText('small')"><slot /><UiInputInfo :info="info" /></span>
      <span v-if="hint || $slots.hint" class="check-hint" :class="uiText('hint')">
        <slot name="hint">{{ hint }}</slot>
      </span>
    </span>
  </label>
</template>

<script setup lang="ts">
// variant="card": Auswahl-Karte (UiTile) mit nativer Checkbox.
import { computed, inject, nextTick, ref, watchEffect } from 'vue'
import { UI_FIELD_ROWS_KEY } from '../../../utils/uiFieldRows'
import { uiText } from '../../../utils/uiTextRoles'
const props = withDefaults(defineProps<{
  /** For array binding: the value added/removed from modelValue when checked/unchecked */
  value?: unknown
  hint?: string
  /** Kurze Erklärung (Info-Icon mit Tooltip hinter dem Titel). */
  info?: string
  disabled?: boolean
  /** Show minus icon (select-all partial state). Visual only — clicking goes to checked. */
  indeterminate?: boolean
  /** `card` = Auswahl-Karte (UiTile): Titel = Default-Slot, Beschreibung = `description`/`hint`, optional Bild/Icon/Zähler */
  variant?: 'default' | 'card'
  /** card: Beschreibung unter dem Titel (Vorrang vor `hint`) */
  description?: string
  /** card: Zähler/Zusatz rechts */
  meta?: string | number
  /** card: Zähler-Chip neben dem Titel */
  badge?: string | number
  /** card: Vorschaubild (oder Slot `#preview`) */
  image?: string
  /** card: Kit-Icon */
  icon?: string
  /** card: `touch` = Tablet/Kasse */
  size?: 'md' | 'touch'
  /** card: Bild oben (`column`) oder links (`row`) */
  cardLayout?: 'row' | 'column'
}>(), { variant: 'default', size: 'md', cardLayout: 'column' })
const model = defineModel<boolean | unknown[]>({ required: true })

// In einem `UiFieldRows`: Zeile mit Titel links, Checkbox rechts.
const isRow = inject<{ layout?: 'stack' | 'row' } | null>(UI_FIELD_ROWS_KEY, null)?.layout === 'row'

const inputRef = ref<HTMLInputElement | null>(null)
watchEffect(() => {
  if (inputRef.value) inputRef.value.indeterminate = props.indeterminate ?? false
})

const isChecked = computed(() =>
  Array.isArray(model.value)
    ? model.value.includes(props.value)
    : model.value,
)

function onChange(e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  if (Array.isArray(model.value)) {
    const arr = [...model.value]
    const i = arr.indexOf(props.value)
    if (checked && i < 0) arr.push(props.value)
    else if (!checked && i >= 0) arr.splice(i, 1)
    model.value = arr
  } else {
    model.value = checked
  }
  // Das Kästchen zeichnet sich aus dem Model, nicht aus dem DOM: lehnt der Aufrufer
  // den Wert ab (Handler übernimmt ihn nicht), den nativen Zustand zurücksetzen,
  // damit Input und Anzeige nie auseinanderlaufen.
  const el = e.target as HTMLInputElement
  nextTick(() => { if (el.checked !== !!isChecked.value) el.checked = !!isChecked.value })
}
</script>

<style scoped>
/* High-specificity selector resists parent scoped-style cascade
   (Vue scoped styles apply parent rules to the child's root element). */
label.check {
  display: inline-flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  position: relative;
  color: var(--neu);
}
label.check.check-disabled { cursor: not-allowed; opacity: 0.55; }

/* Echtes Control über dem Kästchen (unsichtbar, 18px): Klick trifft auch ohne
   Label-Verknüpfung, Tastatur/Leertaste und Fokus bleiben nativ. */
label.check input {
  position: absolute;
  left: 0; top: 1px;
  margin: 0;
  width: 18px; height: 18px;
  opacity: 0;
  cursor: inherit;
}
label.check.fr-row input { left: auto; top: auto; width: 18px; height: 18px; }

.check-box {
  flex-shrink: 0;
  width: 18px; height: 18px;
  /* WCAG 1.4.11: Rahmen ≥ 3:1 auf Weiss/Karten-Grau (aus der Tinte gemischt,
     passt sich der Tool-Theme an). Pro Tool via --check-border-color anpassbar. */
  border: 1.5px solid var(--check-border-color, color-mix(in srgb, var(--neu) 50%, var(--sur)));
  border-radius: var(--radius-s);
  background: var(--check-bg, var(--sur));
  display: inline-flex; align-items: center; justify-content: center;
  color: var(--sur);
  transition: background 120ms, border-color 120ms, box-shadow 120ms;
  margin-top: 1px;
}
/* Mobil/Touch: Trefferfläche ≥ 44px (Label ist das Ziel), Box 20px */
@media (max-width: 720px), (pointer: coarse) {
  label.check:not(.fr-row) { min-height: 44px; align-items: center; }
  label.check:not(.fr-row) .check-box { width: 20px; height: 20px; margin-top: 0; }
  label.check:not(.fr-row) input { width: 20px; height: 20px; top: 50%; transform: translateY(-50%); }
}
label.check:hover:not(.check-disabled) .check-box { border-color: var(--neu); }
label.check input:focus-visible + .check-box {
  border-color: var(--color-focus, var(--pri));
  box-shadow: var(--focus-ring-input, var(--focus-ring));
}
.check-box-on {
  background: var(--pri);
  border-color: var(--pri);
}

/* UiFieldRows: Tabellenzeile (Titel links in der Label-Spalte, Box rechts). */
label.check.fr-row {
  display: grid;
  grid-template-columns: var(--field-rows-label-width, var(--field-rows-label-default, min(160px, 40%))) minmax(0, 1fr);
  column-gap: var(--space-xs);
  align-items: center;
  min-height: 34px;
  padding: 2px var(--fr-inset-x, var(--space-xs));
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--neu-25);
  transition: background var(--transition);
}
label.check.fr-row[data-fr-odd] { background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
label.check.fr-row[data-fr-last] { box-shadow: none; }
label.check.fr-row:hover { background: color-mix(in srgb, var(--info) 25%, var(--sur)); }
label.check.fr-row .check-label { grid-column: 1; grid-row: 1; }
label.check.fr-row .check-title { color: var(--neu); }
label.check.fr-row .check-box { grid-column: 2; grid-row: 1; justify-self: start; margin-top: 0; }
@media (max-width: 560px) {
  label.check.fr-row { grid-template-columns: minmax(0, 1fr) auto; }
  label.check.fr-row .check-box { grid-column: 2; }
}

.check-label { display: inline-flex; flex-direction: column; gap: var(--space-xxxs); }
.check-hint { color: var(--neu); }
</style>
