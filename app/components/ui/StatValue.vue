<!-- @kit gruppe="intern" zweck="Kennzahl-Wert mit Einheit und Ton-Klasse (Teil von UiStatCard und UiStatStrip)." -->
<template>
  <div class="ui-stat-value" :class="toneClass">
    {{ value }}<span v-if="unit" class="stat-unit" :class="uiText('small')">{{ unit }}</span>
  </div>
</template>

<script setup lang="ts">
// Grosse Zahl + kleine Einheit. Schrift/Grösse und Ton-Farbe setzt die Eltern-Komponente auf die Wurzel
// (`.stat-value` bzw. `.stat-v` + `.tone-*`), hier nur die Einheit und die Ton-Klasse.
import { computed } from 'vue'
import { uiStatToneClass, type UiStatTone } from '../../utils/uiStat'
import { uiText } from '../../utils/uiTextRoles'

const props = defineProps<{
  value: string | number
  unit?: string
  /** Farbe des Werts (wird zur Klasse `tone-*`, `error` → `tone-danger`, neutral/default → keine). */
  tone?: UiStatTone
}>()

const toneClass = computed(() => uiStatToneClass(props.tone))
</script>

<style scoped>
.stat-unit {
  margin-left: var(--space-xxxs);
  color: var(--neu);
}
</style>
