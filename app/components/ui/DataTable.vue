<!-- @kit gruppe="Tabellen/Listen / Tabelle" zweck="Einfache Tabelle mit Spalten, Zell-Slots und visueller Sortierung (sortiert der Aufrufer)." statt="Zebra, Gruppen, Spaltenwahl, Ansichten, mobile Karten → UiListTable; Zeilen im Mail-Baustein → UiMailTableRows" beispiel="<UiDataTable :columns='[{ key: `name`, label: `Name` }]' :rows='rows' row-key='id' clickable @row-click='open' />" -->
<template>
  <div class="ui-table-wrap">
    <table class="ui-table" :class="uiText('table-cell')">
      <thead>
        <tr>
          <th
            v-for="col in columns"
            :key="col.key"
            :style="{ width: col.width, textAlign: col.align }"
            :class="[uiText('table-head'), { 'is-sortable': col.sortable }]"
            @click="col.sortable && toggleSort(col.key)"
          >
            <span class="th-inner">
              <slot :name="`header-${col.key}`" :col="col">{{ col.label }}</slot>
              <UiIcon
                v-if="col.sortable && sortKey === col.key"
                :name="sortDir === 'asc' ? 'chevron-up' : 'chevron-down'"
                :size="12"
              />
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(row, i) in rows"
          :key="rowKeyOf(row, i)"
          :class="[{ 'is-clickable': clickable }, resolveRowClass(row, i)]"
          @click="clickable && emit('row-click', row)"
        >
          <td v-for="col in columns" :key="col.key" :style="{ textAlign: col.align }">
            <slot :name="`cell-${col.key}`" :row="row" :value="valueOf(row, col.key)">
              {{ valueOf(row, col.key) }}
            </slot>
          </td>
        </tr>
        <tr v-if="!rows.length && !loading" class="ui-table-empty-row">
          <td :colspan="columns.length">
            <slot name="empty"><UiEmptyState :icon="emptyIcon" :title="emptyText" compact /></slot>
          </td>
        </tr>
        <tr v-if="loading" class="ui-table-empty-row">
          <td :colspan="columns.length"><div class="ui-table-loading"><UiSpinner size="sm" /></div></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
// Generische Tabelle: columns[{key,label,width?,align?,sortable?}] + rows[].
// Zell-Slots #cell-<key>="{ row, value }", Header-Slots #header-<key>, #empty.
// Sortierung ist rein visuell (emit sort-change) — Daten sortiert der Aufrufer.
import { ref, watch } from 'vue'
import { uiText } from '../../utils/uiTextRoles'

export interface DataTableColumn {
  key: string
  label: string
  width?: string
  align?: 'left' | 'center' | 'right'
  sortable?: boolean
}

const props = withDefaults(defineProps<{
  columns: DataTableColumn[]
  rows: Record<string, any>[]
  rowKey?: string | ((row: any, index: number) => string | number)
  rowClass?: string | ((row: any, index: number) => string | Record<string, boolean> | undefined)
  clickable?: boolean
  loading?: boolean
  emptyText?: string
  emptyIcon?: string
  /** Startwert + Sync der Sortierung von aussen (emittiert kein sort-change). */
  sortKey?: string | null
  sortDir?: 'asc' | 'desc'
}>(), {
  sortKey: null,
  sortDir: 'asc',
  rowKey: 'id',
  emptyText: 'Keine Einträge',
  emptyIcon: 'inbox',
})

const emit = defineEmits<{
  'row-click': [row: any]
  'sort-change': [payload: { key: string; dir: 'asc' | 'desc' }]
}>()

const sortKey = ref<string | null>(props.sortKey)
const sortDir = ref<'asc' | 'desc'>(props.sortDir)
watch(() => props.sortKey, (v) => { sortKey.value = v })
watch(() => props.sortDir, (v) => { sortDir.value = v })

function toggleSort(key: string) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else { sortKey.value = key; sortDir.value = 'asc' }
  emit('sort-change', { key, dir: sortDir.value })
}

function valueOf(row: Record<string, any>, key: string) {
  return key.split('.').reduce<any>((acc, k) => (acc == null ? acc : acc[k]), row)
}
function rowKeyOf(row: Record<string, any>, index: number) {
  if (typeof props.rowKey === 'function') return props.rowKey(row, index)
  return valueOf(row, props.rowKey) ?? index
}
function resolveRowClass(row: Record<string, any>, index: number) {
  if (typeof props.rowClass === 'function') return props.rowClass(row, index)
  return props.rowClass
}
</script>

<style scoped>
.ui-table-wrap { overflow-x: auto; border: 1px solid var(--neu-25); border-radius: var(--radius-m); }
.ui-table { width: 100%; border-collapse: collapse; }
.ui-table th {
  text-align: left;
  padding: var(--space-xs) var(--space-s);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
  color: var(--neu);
  background: var(--bg-base);
  border-bottom: 1px solid var(--neu-25);
  white-space: nowrap;
}
.ui-table th.is-sortable { cursor: pointer; user-select: none; }
.ui-table th.is-sortable:hover { color: var(--neu); }
.th-inner { display: inline-flex; align-items: center; gap: var(--space-xxs); }
.ui-table td {
  padding: var(--space-xs) var(--space-s);
  border-bottom: 1px solid var(--neu-25);
  color: var(--neu);
  vertical-align: middle;
}
.ui-table tbody tr:last-child td { border-bottom: none; }
.ui-table tbody tr.is-clickable { cursor: pointer; transition: background-color var(--transition); }
.ui-table tbody tr.is-clickable:hover { background: var(--fill-hover); }
.ui-table tbody tr.is-warning { background: var(--warning-25); }
.ui-table tbody tr.is-warning.is-clickable:hover { background: var(--warning-25); }
.ui-table-empty-row td { padding: var(--space-l); text-align: center; }
.ui-table-loading { display: flex; justify-content: center; padding: var(--space-m); }
</style>
