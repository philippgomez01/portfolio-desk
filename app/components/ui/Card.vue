<script setup lang="ts">
defineProps<{ title?: string; hint?: string; flush?: boolean }>()
</script>

<template>
  <section class="card">
    <header v-if="title || $slots.actions" class="head">
      <div>
        <h2 v-if="title">{{ title }}</h2>
        <p v-if="hint" class="hint">{{ hint }}</p>
      </div>
      <div v-if="$slots.actions" class="actions"><slot name="actions" /></div>
    </header>
    <div class="body" :class="{ flush }">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  min-width: 0;
}

.head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px 0;
}

.hint {
  margin-top: 2px;
  color: var(--text-2);
  font-size: 0.9rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.body {
  padding: 14px 16px 16px;
}

.body.flush {
  padding: 8px 0 4px;
}
</style>
