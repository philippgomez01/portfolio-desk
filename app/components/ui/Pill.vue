<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'ok' | 'warn' | 'crit' | 'info' }>(), { tone: 'info' })
</script>

<template>
  <span class="pill" :class="tone"><slot /></span>
</template>

<style scoped>
.pill {
  display: inline-block;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  white-space: nowrap;
}

.ok {
  color: var(--ok);
  background: var(--ok-bg);
}

.warn {
  color: var(--warn);
  background: var(--warn-bg);
}

.crit {
  color: var(--crit);
  background: var(--crit-bg);
}

.info {
  color: var(--info);
  background: var(--info-bg);
}
</style>
