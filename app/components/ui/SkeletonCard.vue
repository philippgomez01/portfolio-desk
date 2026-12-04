<!-- @kit gruppe="Anzeige / Skeleton" zweck="Platzhalter in Kartenform mit Titel und Zeilen, solange Daten laden." statt="Platzhalter für Tabellen → UiSkeletonTable; einzelne Fläche → UiSkeleton. Nur EXAKTE Platzhalter, nie generisch; Erst-Load einer Fläche → UiViewGate" beispiel="<UiSkeletonCard title :rows='3' />" -->
<template>
  <UiCard class="ui-skeleton-card" :style="minHeight ? { minHeight } : undefined" aria-hidden="true">
    <UiSkeleton v-if="title" height="13px" :width="titleWidth" class="sk-title" />
    <UiSkeleton
      v-for="i in rows"
      :key="i"
      :height="rowHeight"
      :width="i === rows ? '60%' : '100%'"
    />
  </UiCard>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  /** Show a title-width shimmer at the top */
  title?: boolean
  /** Number of content rows */
  rows?: number
  rowHeight?: string
  titleWidth?: string
  /** Reserve a minimum height to match the real content (prevents CLS) */
  minHeight?: string
}>(), {
  title: true,
  rows: 3,
  rowHeight: '13px',
  titleWidth: '40%',
})
</script>

<style scoped>
.ui-skeleton-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: var(--space-l);
}
.sk-title { margin-bottom: var(--space-xxs); }
</style>
