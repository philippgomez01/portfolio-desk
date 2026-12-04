<!-- @kit gruppe="Navigation / Seitenwechsel" zweck="Zurück/Weiter mit Seite X von Y für seitenweise Listen (v-model:page)." statt="Mehrschritt-Ablauf → UiStepper; Karussell-Punkte → UiCarouselDots" beispiel="<UiPagination v-model:page='page' :page-count='12' />" -->
<template>
  <div v-if="pageCount > 1" class="ui-pagination">
    <UiButton variant="ghost" size="sm" icon="chevron-left" :disabled="page <= 1" @click="go(page - 1)">
      {{ prevLabel }}
    </UiButton>
    <span class="pagination-status tnum" :class="uiText('small')">{{ page }} / {{ pageCount }}</span>
    <UiButton variant="ghost" size="sm" icon-right="chevron-right" :disabled="page >= pageCount" @click="go(page + 1)">
      {{ nextLabel }}
    </UiButton>
  </div>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

// Einfache Prev/Seite-X-von-Y/Next-Pagination. v-model:page (1-basiert).
const props = withDefaults(defineProps<{
  pageCount: number
  prevLabel?: string
  nextLabel?: string
}>(), {
  prevLabel: 'Zurück',
  nextLabel: 'Weiter',
})

const page = defineModel<number>('page', { required: true })

function go(p: number) {
  const clamped = Math.min(Math.max(1, p), props.pageCount)
  if (clamped !== page.value) page.value = clamped
}
</script>

<style scoped>
.ui-pagination { display: flex; align-items: center; justify-content: center; gap: var(--space-s); }
.pagination-status { color: var(--neu); font-variant-numeric: tabular-nums; }
</style>
