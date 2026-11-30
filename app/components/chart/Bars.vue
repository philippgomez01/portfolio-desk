<script setup lang="ts">
/**
 * Ranked horizontal bars for a part-of-whole breakdown. One hue: length
 * carries the magnitude, the label carries the identity, and the exact value
 * is always printed, so nothing depends on colour or on hovering.
 */
const props = defineProps<{ rows: { label: string; weight: number; detail: string }[] }>()

const max = computed(() => Math.max(...props.rows.map((r) => r.weight), 0.0001))
</script>

<template>
  <ul class="bars">
    <li v-for="row in rows" :key="row.label" class="bar-row">
      <span class="label">{{ row.label }}</span>
      <span class="track" aria-hidden="true">
        <span class="fill" :style="{ width: `${(row.weight / max) * 100}%` }" />
      </span>
      <span class="value num">{{ (row.weight * 100).toFixed(1) }}%</span>
      <span class="detail num">{{ row.detail }}</span>
    </li>
  </ul>
</template>

<style scoped>
.bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bar-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: 'label value' 'track track' 'detail detail';
  column-gap: 10px;
  row-gap: 3px;
}

.label {
  grid-area: label;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.value {
  grid-area: value;
  font-weight: 600;
}

.track {
  grid-area: track;
  height: 6px;
  border-radius: 3px;
  background: var(--series-track);
}

.fill {
  display: block;
  height: 100%;
  min-width: 2px;
  border-radius: 3px;
  background: var(--series-1);
}

.detail {
  grid-area: detail;
  font-size: 0.82rem;
  color: var(--text-3);
}
</style>
