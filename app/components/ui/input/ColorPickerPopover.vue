<!-- @kit gruppe="Inputs / Picker Farbe" zweck="Farbwähler als schwebendes Popover an einem Anker (Swatch oder Knopf)." statt="Normalfall ist das Farbfeld UiInput type color (nutzt dieses Popover selbst); benannte Markenfarben → UiColorGroup" beispiel="<UiInputColorPickerPopover v-model='color' :open='open' :anchor='anchorEl' @close='open = false' />" -->
<template>
  <Teleport :to="floatingTarget">
    <div
      v-if="open"
      ref="popRef"
      class="ui-input-color-picker-popover"
      :style="style"
      role="dialog"
      aria-label="Farbe wählen"
      @keydown.esc.stop.prevent="close"
    >
      <ColorPicker
        :model-value="modelValue"
        :alpha="alpha"
        :swatches="swatches"
        :palette="palette"
        :palette-label="paletteLabel"
        :tint-backdrop="tintBackdrop"
        :original="original"
        :labels="labels"
        :disabled="disabled"
        @update:model-value="emit('update:modelValue', $event)"
        @pick-palette="emit('pick-palette', $event)"
      />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, toRef } from 'vue'
import ColorPicker from './ColorPicker.vue'
import type { UiColorPickerLabels } from './ColorPicker.vue'
import type { UiColorPaletteEntry, UiColorPalettePick } from '../../../utils/uiColor'
import { useAnchoredFloating } from '../../../composables/useAnchoredFloating'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { useUiFloatingLayer } from '../../../composables/useUiFloatingLayer'
const floatingTarget = useFloatingTarget()

/**
 * Popover-Hülle um ColorPicker: Teleport nach <body>, am Anker (Swatch) positioniert,
 * klappt nach oben wenn unten kein Platz ist. Esc + Klick ausserhalb schliessen.
 */
// kit-standard: kontrolliert — Reicht ColorPicker durch: erneute Wahl derselben Farbe meldet erneut (Tools wenden sie darauf an) — defineModel würde sie verschlucken.
const props = defineProps<{
  open: boolean
  /** Swatch/Knopf, an dem das Popover hängt (Klicks darauf zählen nicht als «ausserhalb»). */
  anchor: HTMLElement | null
  modelValue: string
  alpha?: boolean
  disabled?: boolean
  swatches?: string[]
  palette?: UiColorPaletteEntry[]
  paletteLabel?: string
  tintBackdrop?: string
  original?: string
  labels?: Partial<UiColorPickerLabels>
}>()
const emit = defineEmits<{ 'update:modelValue': [string]; 'pick-palette': [UiColorPalettePick]; close: [] }>()

const popRef = ref<HTMLElement | null>(null)
const anchorRef = toRef(props, 'anchor')
const openRef = toRef(props, 'open')
function close() { emit('close') }

const { style } = useAnchoredFloating(anchorRef, openRef, {
  floatingRef: popRef,
  maxHeight: 560,
  flipThreshold: 400,
  onHidden: close,
})

// ESC in der Capture-Phase (erreicht nichts darunter), Klick daneben per pointerdown; Anker zählt nicht als daneben.
useUiFloatingLayer({
  open: () => props.open,
  onClose: close,
  escape: 'capture',
  outside: { event: 'pointerdown', inside: () => [popRef.value, props.anchor] },
})
</script>

<style scoped>
.ui-input-color-picker-popover {
  width: 288px;
  max-width: calc(100vw - 16px);
  overflow-y: auto;
  padding: var(--space-xs);
  background: var(--sur);
  border: 1px solid color-mix(in srgb, var(--neu) 25%, var(--neu-25));
  border-radius: var(--radius-m);
  box-shadow: var(--shadow-l), 0 0 0 1px var(--neu-25);
  color: var(--neu);
}
</style>
