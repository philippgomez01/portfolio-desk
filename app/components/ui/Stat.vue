<script setup lang="ts">
defineProps<{ label: string; value: string; note?: string }>()
</script>

<template>
  <div class="stat">
    <div class="label">{{ label }}</div>
    <div class="value num">{{ value }}</div>
    <div v-if="note" class="note">{{ note }}</div>
  </div>
</template>

<style scoped>
.stat {
  padding: 14px 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  min-width: 0;
}

.label {
  font-size: 0.85rem;
  color: var(--text-2);
}

.value {
  margin-top: 2px;
  font-size: 1.35rem;
  font-weight: 650;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.note {
  margin-top: 2px;
  font-size: 0.85rem;
  color: var(--text-3);
}
</style>
