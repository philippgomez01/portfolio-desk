<!-- @kit gruppe="Tabellen/Listen / Listen-Bausteine" zweck="Touch-Schnellansicht einer Listenzeile: Label/Wert-Zeilen mit Kopieren und Bearbeiten (Sheet bzw. Dialog)." statt="Beliebiger Dialog → LayoutModal; Seitenpanel → LayoutDrawer; Auswahlliste mit Suche auf Touch → UiInputComboSheet" beispiel="<UiListQuickSheet v-model:open='open' title='Meier AG' :fields='fields' />" -->
<template>
  <LayoutModal v-model:open="open" :title="title" sheet>
    <dl class="qs">
      <div v-for="f in fields" :key="f.key" class="qs-row">
        <dt class="qs-k" :class="uiText('small')">{{ f.label }}</dt>
        <dd class="qs-v">
          <UiListEditCell
            v-if="!blank(f) || (f.edit && f.save)" always :text="blank(f) ? '–' : f.text" :copy="blank(f) ? '' : f.copy"
            :edit="f.edit" :value="f.value" :options="f.options" :save="f.save" :required="f.required" :create="f.create" :create-label="f.createLabel" :labels="labels"
          />
          <span v-else class="qs-empty">–</span>
        </dd>
      </div>
    </dl>
    <template v-if="openTo" #footer>
      <UiButton :to="openTo" block @click="open = false">{{ openLabel || L.open }}</UiButton>
    </template>
  </LayoutModal>
</template>

<script setup lang="ts">
// Touch-Schnellansicht einer Listenzeile (Ersatz für die Hover-Icons der Zellen): Bottom-Sheet (mobil) bzw. Dialog mit
// Label | Wert-Zeilen, jede Zeile eine UiListEditCell `always` (Kopieren + Bearbeiten, inkl. select/combobox/date).
// Aufrufer öffnet es per `@row-longpress` von UiListTable und/oder Kebab-Eintrag «Schnell bearbeiten».
// - fields: UiListQuickField[] { key, label, text, edit?, value?, options?, save?, copy?, required?, create?, createLabel? }
// - openTo + openLabel: Button «Öffnen» (volle Breite) unten, schliesst das Sheet.
import { computed } from 'vue'
import LayoutModal from '../../layout/Modal.vue'
import UiButton from '../Button.vue'
import UiListEditCell from './EditCell.vue'
import { UI_LIST_LABELS } from '../../../utils/uiListTypes'
import type { UiListLabels, UiListQuickField } from '../../../utils/uiListTypes'
import { uiText } from '../../../utils/uiTextRoles'

const props = defineProps<{
  title?: string
  fields: UiListQuickField[]
  openTo?: string
  openLabel?: string
  labels?: Partial<UiListLabels>
}>()
const open = defineModel<boolean>('open', { default: false })
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const blank = (f: UiListQuickField) => !(f.text ?? '').toString().trim()
</script>

<style scoped>
.qs { margin: 0; padding: 0; }
.qs-row { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: var(--space-m); align-items: center; min-height: 44px; }
.qs-row + .qs-row { border-top: 1px solid var(--neu-25); }
.qs-k { margin: 0; color: var(--neu); }
.qs-v { margin: 0; min-width: 0; color: var(--neu); }
.qs-empty { color: var(--neu); }
</style>
