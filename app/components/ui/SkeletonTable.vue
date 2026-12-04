<!-- @kit gruppe="Anzeige / Skeleton" zweck="Platzhalter in Tabellenform mit Kopf und Zeilen, solange Daten laden." statt="Platzhalter für Karten → UiSkeletonCard; einzelne Fläche → UiSkeleton. Nur für EXAKTE Platzhalter (bekannte Struktur), nie generisch; Erst-Load einer Fläche → UiViewGate" beispiel="<UiSkeletonTable :rows='5' :cols='4' />" -->
<template>
  <UiCard class="ui-skeleton-table" aria-hidden="true">
    <!-- header row -->
    <div class="sk-row sk-header">
      <UiSkeleton v-for="i in cols" :key="i" height="10px" :width="headerWidths[i - 1] || '80px'" />
    </div>
    <!-- data rows -->
    <div v-for="r in rows" :key="r" class="sk-row">
      <div class="sk-cell-first">
        <UiSkeleton width="36px" height="36px" radius="8px" />
        <div class="sk-cell-meta">
          <UiSkeleton height="13px" width="140px" />
          <UiSkeleton height="11px" width="90px" />
        </div>
      </div>
      <UiSkeleton v-for="i in cols - 1" :key="i" height="13px" :width="cellWidth" />
    </div>
  </UiCard>
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  rows?: number
  cols?: number
  cellWidth?: string
  headerWidths?: string[]
}>(), {
  rows: 6,
  cols: 4,
  cellWidth: '60px',
  headerWidths: () => [],
})
</script>

<style scoped>
.ui-skeleton-table {
  padding: 0;
  overflow: hidden;
}
.sk-row {
  display: flex;
  align-items: center;
  gap: var(--space-m);
  padding: 14px var(--space-m);
  border-bottom: 1px solid var(--neu-25);
}
.sk-row:last-child { border-bottom: none; }
.sk-header {
  background: var(--sur);
  padding: var(--space-s) var(--space-m);
}
.sk-cell-first {
  display: flex;
  align-items: center;
  gap: var(--space-s);
  flex: 1;
  min-width: 0;
}
.sk-cell-meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
</style>
