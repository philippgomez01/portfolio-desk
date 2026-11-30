<script setup lang="ts" generic="Row extends object">
export interface Column {
  key: string
  label: string
  align?: 'left' | 'right'
}

defineProps<{ columns: Column[]; rows: Row[]; rowKey?: (row: Row, index: number) => string | number; empty?: string }>()
defineSlots<Record<string, (props: { row: Row }) => unknown>>()

const cell = (row: Row, key: string) => (row as Record<string, unknown>)[key]
</script>

<template>
  <div class="scroll">
    <table>
      <thead>
        <tr>
          <th v-for="col in columns" :key="col.key" :class="col.align" scope="col">{{ col.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, index) in rows" :key="rowKey ? rowKey(row, index) : index">
          <td v-for="col in columns" :key="col.key" :class="[col.align, { num: col.align === 'right' }]">
            <slot :name="col.key" :row="row">{{ cell(row, col.key) }}</slot>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="columns.length" class="empty">{{ empty ?? 'Nothing to show.' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.scroll {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.93rem;
}

th {
  padding: 8px 16px;
  text-align: left;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
  white-space: nowrap;
  border-bottom: 1px solid var(--border);
}

td {
  padding: 9px 16px;
  vertical-align: top;
  border-bottom: 1px solid var(--border);
}

tbody tr:last-child td {
  border-bottom: 0;
}

.right {
  text-align: right;
  white-space: nowrap;
}

.empty {
  padding: 24px 16px;
  text-align: center;
  color: var(--text-2);
}
</style>
