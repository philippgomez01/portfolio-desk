<!-- @kit gruppe="intern" zweck="Teil von UiInput: Farbfeld (type=color) aus Swatch-Knopf, editierbarem Hex-Feld und Kit-Farbwähler." -->
<template>
  <div class="ui-input__color ctrl ctrl-color">
    <button
      ref="swatchRef"
      type="button"
      class="color-swatch"
      :class="{ 'is-white': !!palette?.length }"
      :style="{ '--c': colorCss } as any"
      :disabled="disabled"
      :aria-label="label ? `${label}: Farbe wählen` : 'Farbe wählen'"
      aria-haspopup="dialog"
      :aria-expanded="pickerOpen"
      @click="pickerOpen = !pickerOpen"
    />
    <input
      :id="id"
      ref="hexRef"
      type="text"
      class="color-hex"
      :class="[uiText('small'), { 'is-invalid': hexInvalid }]"
      :value="hexShown"
      :disabled="disabled"
      :required="required"
      maxlength="9"
      spellcheck="false"
      autocomplete="off"
      :aria-invalid="!!error || hexInvalid || undefined"
      v-bind="inputAttrs"
      @input="(e: Event) => onHexInput((e.target as HTMLInputElement).value)"
      @keydown.enter.prevent="commitHex"
      @blur="(e: FocusEvent) => { commitHex(); emit('blur', e) }"
      @focus="(e: FocusEvent) => emit('focus', e)"
    />
    <ColorPickerPopover
      :open="pickerOpen"
      :anchor="swatchRef"
      :model-value="hexValue"
      :alpha="alpha"
      :swatches="swatches"
      :palette="palette"
      :palette-label="paletteLabel"
      :tint-backdrop="tintBackdrop"
      :disabled="disabled"
      @update:model-value="(v: string) => emit('value', v)"
      @pick-palette="(p: UiColorPalettePick) => emit('pick-palette', p)"
      @close="pickerOpen = false"
    />
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput (type="color"): Swatch-Knopf öffnet den Kit-Farbwähler (ColorPickerPopover), daneben ein direkt
// editierbares Hex-Feld. Nur gültige Werte gehen nach aussen (`value` beim Tippen, `commit` bei Enter/Verlassen);
// Ungültiges wird markiert und beim Verlassen zurückgesetzt. Mit Palette sind 8-stellige Werte (Alpha-Stufen) erlaubt.
// Rahmen/Grösse kommen vom Feld (.ctrl); die Wurzel trägt deshalb die Klassen `ctrl ctrl-color`.
import { computed, ref, watch } from 'vue'
import ColorPickerPopover from './ColorPickerPopover.vue'
import type { UiColorPaletteEntry, UiColorPalettePick } from '../../../utils/uiColor'
import { normalizeHex, parseColor, rgbaToHex } from '../../../utils/uiColor'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  /** Aktueller Wert (Hex-String). */
  value?: string | number | string[] | null
  /** id des Hex-Felds (`<label for>` von UiInput zeigt darauf). */
  id?: string
  label?: string
  disabled?: boolean
  required?: boolean
  error?: string
  alpha?: boolean
  swatches?: string[]
  palette?: UiColorPaletteEntry[]
  paletteLabel?: string
  tintBackdrop?: string
  /** Attribute des Aufrufers von UiInput ($attrs) — landen am Hex-Feld. */
  inputAttrs?: Record<string, unknown>
}>()

const emit = defineEmits<{
  /** Neuer gültiger Wert (Tippen, Farbwähler). */
  value: [hex: string]
  /** Übernommen (Enter/Verlassen mit geändertem Entwurf). */
  commit: [hex: string]
  'pick-palette': [pick: UiColorPalettePick]
  focus: [FocusEvent]
  blur: [FocusEvent]
}>()

const pickerOpen = ref(false)
const swatchRef = ref<HTMLElement | null>(null)
const hexRef = ref<HTMLInputElement | null>(null)
const draft = ref<string | null>(null)

// Mit Palette sind 8-stellige Werte (Alpha-Stufen) erlaubt, auch ohne `alpha`
const withAlpha = computed(() => !!props.alpha || !!props.palette?.length)
const hexValue = computed(() => {
  const raw = (props.value as string) || '#000000' // ui-kit: ok — Datenfarbe (Standardwert eines gespeicherten Felds)
  const p = parseColor(raw)
  return p ? rgbaToHex(p, withAlpha.value && p.a < 1) : raw
})
const hexShown = computed(() => draft.value ?? hexValue.value)
const colorCss = computed(() => { const p = parseColor(hexValue.value); return p ? rgbaToHex(p, true) : 'transparent' })
const hexInvalid = computed(() => draft.value !== null && normalizeHex(draft.value, withAlpha.value) === null)

function onHexInput(v: string) {
  draft.value = v
  const n = normalizeHex(v, withAlpha.value)
  if (n && n !== hexValue.value) emit('value', n)
}
function commitHex() {
  if (draft.value === null) return
  const n = normalizeHex(draft.value, withAlpha.value)
  if (n && n !== hexValue.value) emit('commit', n)
  draft.value = null
}

watch(() => props.disabled, (d) => { if (d) pickerOpen.value = false })

defineExpose({ el: hexRef })
</script>

<style scoped>
.color-swatch {
  position: relative;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  cursor: pointer;
  flex-shrink: 0;
  overflow: hidden;
  background-image:
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%),
    linear-gradient(45deg, var(--neu-25) 25%, transparent 25%, transparent 75%, var(--neu-25) 75%);
  background-size: 8px 8px;
  background-position: 0 0, 4px 4px;
}
.color-swatch.is-white { background-image: none; background-color: var(--ui-color-backdrop, var(--on-media)); }
.color-swatch::after { content: ''; position: absolute; inset: 0; background: var(--c, transparent); }
.color-swatch:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.color-swatch:disabled { cursor: not-allowed; }
.color-hex {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-family: var(--font-code);
  color: var(--neu);
  text-transform: uppercase;
}
.color-hex.is-invalid { color: var(--error); }
</style>
