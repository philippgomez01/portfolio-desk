<!-- @kit gruppe="Layout / Seitenstruktur" zweck="Zwischenüberschrift eines Abschnitts mit optionalem Zähler, Trennlinie und Aktionen." statt="Seitentitel → UiPage; Abschnittskopf mit Zurück-Link → UiPageHeader; Kennzeichnung in der Sidebar → UiSidebarSection" beispiel="<UiSectionHeader title='Offene Posten' :count='4' line />" -->
<template>
  <div class="section-header">
    <div class="section-header-text">
      <h3 class="section-title" :class="uiText('title-section')">
        <slot name="title">{{ title }}</slot>
        <span v-if="count !== undefined" class="section-count" :class="uiText('small')">{{ count }}</span>
      </h3>
    </div>
    <div v-if="line" class="section-line" aria-hidden="true" />
    <div v-if="$slots.actions" class="section-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

defineProps<{
  /** Omit when using the #title slot for custom content (e.g. icon + text) */
  title?: string
  /** @deprecated Subtitles are no longer rendered — the tool relies on clear titles + UX, not explanatory text. Kept only so existing call sites don't break; do not add new ones. */
  subtitle?: string
  /** Anzahl-Badge neben dem Titel (z.B. Listen-Länge) */
  count?: number | string
  /** Horizontale Trennlinie zwischen Titel und Actions (Dashboard-Stil) */
  line?: boolean
}>()
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-m);
  min-height: 36px;
}
.section-header-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-xxs);
  min-width: 0;
}
.section-title {
  margin: 0;
  color: var(--neu);
  letter-spacing: var(--tracking-tight);
}
.section-count {
  margin-left: var(--spacing-xs);
  color: var(--neu);
  font-variant-numeric: tabular-nums;
  letter-spacing: inherit;
}
.section-line {
  flex: 1;
  height: 1px;
  background: var(--fill-muted);
}
.section-actions {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  flex-shrink: 0;
}
</style>
