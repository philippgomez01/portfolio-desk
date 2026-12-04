<!-- @kit gruppe="Tabellen/Listen / Listen-Bausteine" zweck="Änderungsleiste der aktiven Listen-Ansicht: Speichern, Als neue Ansicht, Verwerfen (nur bei Änderung sichtbar)." statt="Ansicht wählen → UiListViewsMenu (von UiListToolbar eingebunden)" beispiel="<UiListViewChanges :views='views' />" -->
<template>
  <div v-if="V.dirty" class="ui-list-view-changes vc" :class="uiText('small')" role="group" :aria-label="L.viewChanged">
    <span class="vc-label">{{ L.viewChangedShort }} ·</span>
    <UiButton v-if="V.canSave" class="vc-btn" variant="text" @click="V.saveChanges()">{{ L.viewSave }}</UiButton>
    <UiButton class="vc-btn" variant="text" @click="dlg = true">{{ newTitle }}</UiButton>
    <UiButton class="vc-btn" variant="text" @click="V.revert()">{{ L.viewDiscard }}</UiButton>
    <ViewNameDialog v-model:open="dlg" :title="newTitle" :labels="labels" @submit="(p) => V.saveAsTab(p.name, p.shared)" />
  </div>
</template>

<script setup lang="ts">
// Änderungs-Leiste der aktiven Ansicht (`views` = useUiListViews): rendert NICHTS, solange die Ansicht nicht geändert ist. Sonst
// «Geändert ·» + Textknöpfe: «Speichern» (überschreibt die gespeicherte, editierbare Ansicht mit dem Ist-Zustand; `views.canSave`),
// «Als neue Ansicht» (Namensdialog) und «Verwerfen» (zurück auf die Basis). Bei Presets / «Alle» nur «Als neue Ansicht» + «Verwerfen».
// Platz: Slot `#chips-end` der UiListTable (Chip-Zeile) oder frei (z.B. Board-Ansicht). Props: `views`, `labels`.
import { computed, ref } from 'vue'
import type { UiListViews } from '../../../composables/useUiListViews'
import type { UiListLabels } from '../../../utils/uiListTypes'
import { UI_LIST_LABELS } from '../../../utils/uiListTypes'
import UiButton from '../Button.vue'
import ViewNameDialog from './ViewNameDialog.vue'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{ views: UiListViews; labels?: Partial<UiListLabels> }>()
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const V = computed(() => props.views)
const newTitle = computed(() => (L.value.viewNewTab ?? '').replace('…', ''))
const dlg = ref(false)
</script>

<style scoped>
.vc { display: inline-flex; align-items: center; flex-wrap: wrap; gap: var(--spacing-xs); }
.vc-label { color: var(--neu); white-space: nowrap; }
.vc-btn { white-space: nowrap; }
</style>
