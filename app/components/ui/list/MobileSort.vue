<!-- @kit gruppe="Navigation / Mobile Helfer" zweck="Sortierauswahl mit Auf/Ab-Knopf für Listen auf Mobile, wo die sortierbaren Spaltenköpfe fehlen." statt="Desktop-Tabelle: sortierbare Spaltenköpfe von UiListTable" beispiel="<UiListMobileSort v-model:sort='sort' v-model:dir='dir' :options='[{ value: `name`, label: `Name` }]' />" -->
<template>
  <div class="ui-list-mobile-sort" :class="{ 'ums--always': always }">
    <UiInput v-model="sort" class="ums-select" type="select" :label="label" :options="options" />
    <UiIconButton
      class="ums-dir"
      :icon="dir === 'asc' ? 'arrow-up' : 'arrow-down'"
      :title="dir === 'asc' ? ascLabel : descLabel"
      @click="dir = dir === 'asc' ? 'desc' : 'asc'"
    />
  </div>
</template>

<script setup lang="ts">
// Sortierauswahl für Listen auf Mobile (dort fehlen die sortierbaren Spaltenköpfe):
//   <UiListMobileSort v-model:sort="sort" v-model:dir="dir" :options="[{ value: 'name', label: 'Name' }]" label="Sortierung" />
// Auswahl + Auf/Ab-Knopf. Standardmässig nur ≤720px sichtbar (`always` = überall). Texte kommen vom Aufrufer.
defineProps<{
  options: { value: string; label: string }[]
  label?: string
  /** Auch auf Desktop anzeigen. */
  always?: boolean
  ascLabel?: string
  descLabel?: string
}>()
const sort = defineModel<string>('sort', { default: '' })
const dir = defineModel<'asc' | 'desc'>('dir', { default: 'asc' })
</script>

<style scoped>
.ui-list-mobile-sort { display: none; align-items: center; gap: var(--spacing-xs); }
.ums--always { display: flex; }
@media (max-width: 720px) { .ui-list-mobile-sort { display: flex; } }
.ums-select { flex: 1; min-width: 0; }
.ums-dir { flex-shrink: 0; }
</style>
