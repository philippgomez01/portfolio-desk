<!-- @kit gruppe="intern" zweck="Teil von UiInput: Auswahl als Beigabe links/rechts im Feld (prefixSelectOptions / suffixSelectOptions)." -->
<template>
  <div :class="['ui-input__affix-select', 'adornment', side === 'left' ? 'adornment--left' : 'adornment--right', 'adornment--select']">
    <select
      ref="selRef"
      class="adorn-select" :class="uiText('large')"
      :value="value"
      @change="emit('pick', ($event.target as HTMLSelectElement).value)"
    >
      <option v-for="opt in options" :key="opt" :value="opt">{{ opt }}</option>
    </select>
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput: kleines Select als Beigabe vor bzw. hinter der Eingabe (z. B. Währung, Einheit). Rahmen/Fläche der
// Beigabe (.adornment) gestaltet das umgebende Feld; hier nur das Select selbst mit eigenem Pfeil.
import { onMounted, ref } from 'vue'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  /** Links (vor der Eingabe) oder rechts. */
  side: 'left' | 'right'
  options?: string[]
  value?: string
}>()

const emit = defineEmits<{
  /** Neue Auswahl (UiInput meldet sie als update:prefixSelectValue bzw. update:suffixSelectValue). */
  pick: [value: string]
}>()

const selRef = ref<HTMLSelectElement | null>(null)

// SSR-Hydration: Vue 3.5 setzt `:value` beim Hydrieren nur für <input>/<option>, nicht für
// <select>, und SSR rendert kein `selected` → der Select zeigt die ERSTE Option, obwohl das
// Model etwas anderes hält. Nach dem Mount den DOM-Wert einmal ans Model ziehen (ohne SSR
// ist das ein No-op, da der Wert schon stimmt).
onMounted(() => {
  const el = selRef.value
  if (el && el.value !== String(props.value ?? '')) el.value = String(props.value ?? '')
})
</script>

<style scoped>
.adorn-select {
  height: 100%;
  padding: 0 10px;
  border: none;
  background: transparent;
  color: var(--neu);
  font-family: inherit;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' stroke='%23888' stroke-width='1.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 8px center;
  padding-right: 26px;
  min-width: 0;
}
.adorn-select:focus { outline: none; box-shadow: none; }
</style>
