<script setup lang="ts">
const model = defineModel<string>({ required: true })
defineProps<{ tabs: { key: string; label: string; count?: number }[] }>()
</script>

<template>
  <div class="tabs" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      role="tab"
      class="tab"
      :class="{ active: model === tab.key }"
      :aria-selected="model === tab.key"
      @click="model = tab.key"
    >
      {{ tab.label }}
      <span v-if="tab.count" class="count num">{{ tab.count }}</span>
    </button>
  </div>
</template>

<style scoped>
.tabs {
  display: flex;
  gap: 2px;
  overflow-x: auto;
  border-bottom: 1px solid var(--border);
}

.tab {
  padding: 8px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--text-2);
  font: inherit;
  font-weight: 550;
  white-space: nowrap;
  cursor: pointer;
}

.tab:hover {
  color: var(--text);
}

.tab.active {
  color: var(--text);
  border-bottom-color: var(--accent);
}

.count {
  margin-left: 4px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--surface-2);
  font-size: 0.78rem;
}
</style>
