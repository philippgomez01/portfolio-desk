<!-- @kit gruppe="Navigation / Seitenwechsel" zweck="Zurück-Link mit Pfeil, optional mit Breadcrumb-Spur zur aktuellen Detailseite." statt="Schritte eines Ablaufs → UiStepper; Blättern in Listen → UiPagination." beispiel="<UiBackLink to='/kunden' label='Kunden' />" -->
<template>
  <nav class="ui-backlink" :class="uiText('small')" :aria-label="label">
    <NuxtLink :to="to" class="ui-backlink-a">
      <UiIcon name="arrow-left" :size="14" />
      <span>{{ label }}</span>
    </NuxtLink>
    <template v-for="(t, i) in trail" :key="i">
      <UiIcon name="chevron-right" :size="12" class="ui-backlink-sep" />
      <span class="ui-backlink-crumb" :aria-current="i === trail!.length - 1 ? 'page' : undefined">{{ t }}</span>
    </template>
  </nav>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Zurück-Link mit Pfeil; `trail` ergänzt eine Breadcrumb-Spur:  <UiBackLink to="/tickets" label="Tickets" :trail="['Heizung defekt']" />
defineProps<{ to: string; label: string; trail?: string[] }>()
</script>

<style scoped>
.ui-backlink { display: flex; align-items: center; flex-wrap: wrap; gap: var(--spacing-xs); color: var(--neu); margin-bottom: var(--space-xs); }
.ui-backlink-a { display: inline-flex; align-items: center; gap: var(--spacing-xs); color: var(--neu); text-decoration: none; }
.ui-backlink-a:hover { color: var(--pri); }
.ui-backlink-a:focus-visible { outline: 2px solid var(--pri); outline-offset: 2px; border-radius: var(--radius-s, 4px); }
.ui-backlink-sep { color: var(--neu); }
.ui-backlink-crumb { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (max-width: 720px) { .ui-backlink-a { min-height: 44px; } }
</style>
