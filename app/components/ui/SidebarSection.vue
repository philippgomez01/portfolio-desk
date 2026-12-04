<!-- @kit gruppe="Navigation / Sidebar" zweck="Kleines Gruppen-Label zwischen Sidebar-Links." statt="Abschnittstitel im Inhalt → UiSectionHeader" beispiel="<UiSidebarSection label='Verwaltung' />" -->
<template>
  <div class="ui-sidebar-label" :class="uiText('hint-strong')"><slot>{{ label }}</slot></div>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Kleines Gruppen-/Eyebrow-Label zwischen Sidebar-Links.
defineProps<{ label?: string }>()
</script>

<style scoped>
/* Folgt der `.eyebrow`-Konvention aus theme/base.css (11px / .12em / muted) —
   vorher wich das Label als einziges davon ab. */
.ui-sidebar-label {
  padding: var(--space-s) var(--space-s) var(--space-xxxs);
  margin-inline: var(--space-xxs);
  letter-spacing: var(--tracking-caps);
  text-transform: uppercase;
  color: var(--neu);
}
</style>
