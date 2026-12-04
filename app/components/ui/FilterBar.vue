<!-- @kit gruppe="Tabellen/Listen / Listen-Bausteine" zweck="Listen-Kopf mit Suchfeld, Slot für Filter-Controls und Aktionen rechts." statt="Fertige Liste mit Suche, Sortierung, Ansichten → UiListToolbar (nutzt diese Leiste)" beispiel="<UiFilterBar v-model:search='query' placeholder='Suchen'><template #actions><UiButton>Neu</UiButton></template></UiFilterBar>" -->
<template>
  <div class="ui-filter-bar">
    <div v-if="searchable" class="filter-search">
      <UiIcon name="search" :size="15" class="filter-search-icon" />
      <input
        class="filter-search-input" :class="uiText('small')"
        type="search"
        :value="search"
        :placeholder="placeholder"
        @input="search = ($event.target as HTMLInputElement).value"
      />
    </div>
    <div v-if="$slots.default" class="filter-controls"><slot /></div>
    <div v-if="$slots.actions" class="filter-actions"><slot name="actions" /></div>
  </div>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Listen-Kopf: Suchfeld (v-model:search) + Slot für Filter-Controls
// (UiInputSegmentedPicker / UiInput type=combobox) + #actions rechts.
withDefaults(defineProps<{
  placeholder?: string
  searchable?: boolean
}>(), {
  placeholder: 'Suchen…',
  searchable: true,
})

const search = defineModel<string>('search', { default: '' })
</script>

<style scoped>
.ui-filter-bar {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  flex-wrap: wrap;
}
.filter-search {
  position: relative;
  flex: 1;
  min-width: 180px;
  display: flex;
  align-items: center;
}
.filter-search-icon { position: absolute; left: var(--space-s); color: var(--neu); pointer-events: none; }
.filter-search-input {
  width: 100%;
  padding: var(--space-xs) var(--space-s) var(--space-xs) 34px;
  color: var(--neu);
  background: var(--sur);
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-s);
  transition: border-color var(--transition), box-shadow var(--transition);
}
.filter-search-input:focus { outline: none; border-color: var(--color-focus, var(--pri)); box-shadow: var(--focus-ring-input, var(--focus-ring)); }
.filter-controls { display: flex; align-items: center; gap: var(--space-xs); flex-wrap: wrap; }
.filter-actions { display: flex; align-items: center; gap: var(--space-xs); margin-left: auto; }
</style>
