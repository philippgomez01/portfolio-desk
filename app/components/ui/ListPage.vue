<!-- @kit gruppe="Layout / Seitenstruktur" zweck="Gerüst einer Listenseite: Titel + Aktion, Werkzeugleiste, Inhalt, Zustände lädt/leer/Fehler, Paginierung." statt="Listenseite, Übersicht, Verzeichnis mit Tabelle oder Karten → UiListPage; Detailseite → UiDetailPage; öffentliche Seite → UiPublicPage; freie Seite → UiPage" geruest="1" beispiel="<UiListPage title='Kunden' action-label='Neu' :loading='pending' :empty='!rows.length' searchable @action='create'> <UiListTable :columns='cols' :rows='rows' /> </UiListPage>" -->
<template>
  <UiPage :title="title" :subtitle="subtitle" :width="width" :sticky-header="stickyHeader" class="ui-list-page" data-page-scaffold="list">
    <template #title-prefix><slot name="title-prefix" /></template>
    <template #title-suffix><slot name="title-suffix" /></template>
    <template v-if="$slots.subtitle" #subtitle><slot name="subtitle" /></template>
    <template v-if="$slots.actions || actionLabel" #actions>
      <slot name="actions">
        <UiButton variant="primary" :icon="actionIcon" @click="emit('action')">{{ actionLabel }}</UiButton>
      </slot>
    </template>
    <template v-if="$slots.toolbar || toolbarKind !== 'none'" #toolbar>
      <div class="ulp-toolbar">
        <slot name="toolbar">
          <UiListToolbar
            v-if="toolbarKind === 'list'" v-model:search="search" v-model:mode="mode" v-model:select-mode="selectMode"
            :placeholder="searchPlaceholder" :views="views" :modes="modes" :columns="columns" :selectable="selectable" :filter-count="filterCount"
            @columns="emit('columns')"
          >
            <slot name="filters" />
            <template v-if="$slots['toolbar-actions']" #actions><slot name="toolbar-actions" /></template>
            <template v-if="$slots['filters-mobile']" #mobile="m"><slot name="filters-mobile" v-bind="m" /></template>
          </UiListToolbar>
          <UiFilterBar v-else v-model:search="search" :searchable="searchable" :placeholder="searchPlaceholder">
            <slot name="filters" />
            <template v-if="$slots['toolbar-actions']" #actions><slot name="toolbar-actions" /></template>
          </UiFilterBar>
        </slot>
      </div>
    </template>

    <template v-if="state === 'loading'">
      <slot name="loading">
        <UiSkeletonTable v-if="skeleton === 'table'" :rows="skeletonRows" />
        <template v-else-if="skeleton === 'cards'"><UiSkeletonCard v-for="i in Math.min(skeletonRows, 4)" :key="i" title :rows="2" /></template>
      </slot>
    </template>
    <slot v-else-if="state === 'error'" name="error" :message="errorText" :retry="() => emit('retry')">
      <UiEmptyState card icon="alert-triangle" :title="errorTitle" :sub="errorText" :cta-label="retryLabel" cta-icon="refresh" @cta="emit('retry')" />
    </slot>
    <slot v-else-if="state === 'empty'" name="empty">
      <UiEmptyState card :icon="emptyIcon" :title="emptyTitle" :sub="emptySub" :cta-label="emptyCtaLabel" :cta-icon="emptyCtaIcon" @cta="emit('empty-cta')" />
    </slot>
    <slot v-else />

    <div v-if="hasFoot" class="ulp-foot">
      <slot name="footer">
        <UiPagination v-if="pageCount > 1" v-model:page="page" :page-count="pageCount" />
        <UiButton v-if="hasMore" variant="ghost" :loading="loadingMore" @click="emit('load-more')">{{ loadMoreLabel }}</UiButton>
      </slot>
    </div>
  </UiPage>
</template>

<script setup lang="ts">
/**
 * UiListPage — Gerüst für Listenseiten, gebaut auf UiPage. Alles per Slot übersteuerbar.
 *
 *   <UiListPage title="Tickets" action-label="Neu" action-icon="plus" v-model:search="q"
 *     :loading="pending" :error="error" :empty="!rows.length" empty-title="Keine Tickets"
 *     empty-cta-label="Ticket anlegen" v-model:page="page" :page-count="pages"
 *     @action="create" @empty-cta="create" @retry="refresh">
 *     <template #filters><UiInput v-model="status" type="select" … /></template>
 *     <UiListTable … />
 *   </UiListPage>
 */
import { computed, useSlots } from 'vue'
import UiPage from './Page.vue'
import UiButton from './Button.vue'
import UiEmptyState from './EmptyState.vue'
import UiFilterBar from './FilterBar.vue'
import UiListToolbar from './list/Toolbar.vue'
import UiPagination from './Pagination.vue'
import UiSkeletonTable from './SkeletonTable.vue'
import UiSkeletonCard from './SkeletonCard.vue'
import type { UiListViews } from '../../composables/useUiListViews'
import { useUiPageState, uiPageErrorText } from '../../composables/useUiPageState'

const props = withDefaults(defineProps<{
  title: string
  /** Zeile unter der Titelleiste; reicher Inhalt per Slot `subtitle`. */
  subtitle?: string
  width?: 'narrow' | 'default' | 'wide' | 'full'
  stickyHeader?: boolean
  /** Primäre Aktion rechts in der Titelleiste (Text); ohne Label kein Knopf (oder Slot `actions`). */
  actionLabel?: string
  actionIcon?: string
  /** Erst-Load läuft → Platzhalter (oder Slot `loading`; für exakten Abdruck besser UiViewGate im Inhalt). */
  loading?: boolean
  /** Fehlertext, `true` = Standardtext, leer/`null` = kein Fehler. */
  error?: string | boolean | null
  errorTitle?: string
  retryLabel?: string
  /** Keine Einträge (nicht wegen Suche/Filter — dafür `emptyTitle`/`emptySub` anpassen). */
  empty?: boolean
  emptyTitle?: string
  emptySub?: string
  emptyIcon?: string
  emptyCtaLabel?: string
  emptyCtaIcon?: string
  /** Platzhalter beim Laden: `table` (Default), `cards` oder `none`. */
  skeleton?: 'table' | 'cards' | 'none'
  skeletonRows?: number
  /** Werkzeugleiste: `auto` (Default) = Listen-Leiste bei views/modes/columns/selectable, sonst Filter-Leiste bei searchable/#filters, sonst keine. */
  toolbar?: 'auto' | 'filter' | 'list' | 'none'
  /** Suchfeld in der Werkzeugleiste (v-model:search). */
  searchable?: boolean
  searchPlaceholder?: string
  /** Optionen der Listen-Leiste (siehe UiListToolbar). */
  views?: UiListViews
  modes?: { value: string; icon: string; label: string }[]
  columns?: boolean
  selectable?: boolean
  filterCount?: number
  /** Seitenweise: `pageCount` > 1 zeigt UiPagination (v-model:page). */
  pageCount?: number
  /** «Mehr laden»: Knopf im Fuss, solange `hasMore`. */
  hasMore?: boolean
  loadingMore?: boolean
  loadMoreLabel?: string
}>(), {
  width: 'default', errorTitle: 'Das hat nicht geklappt', retryLabel: 'Erneut versuchen',
  emptyTitle: 'Noch nichts da', emptyIcon: 'forms', skeleton: 'table', skeletonRows: 6, toolbar: 'auto',
  searchable: false, searchPlaceholder: 'Suchen…', filterCount: 0, pageCount: 0, loadMoreLabel: 'Mehr laden',
})
const emit = defineEmits<{ action: []; retry: []; 'empty-cta': []; 'load-more': []; columns: [] }>()
const search = defineModel<string>('search', { default: '' })
const mode = defineModel<string>('mode', { default: '' })
const selectMode = defineModel<boolean>('selectMode', { default: false })
const page = defineModel<number>('page', { default: 1 })

const slots = useSlots()
const { state } = useUiPageState(() => props)
const errorText = computed(() => uiPageErrorText(props.error, 'Die Daten konnten nicht geladen werden.'))
const toolbarKind = computed<'filter' | 'list' | 'none'>(() => {
  if (props.toolbar !== 'auto') return props.toolbar
  if (props.views || props.modes?.length || props.columns || props.selectable) return 'list'
  return props.searchable || slots.filters ? 'filter' : 'none'
})
const hasFoot = computed(() => state.value === 'ready' && (props.pageCount > 1 || props.hasMore || !!slots.footer))
</script>

<style scoped>
.ulp-toolbar { flex: 1; min-width: 0; }
.ulp-foot { display: flex; justify-content: center; align-items: center; gap: var(--space-xs); flex-wrap: wrap; }
@media (max-width: 720px) { .ulp-foot :deep(.ui-btn), .ulp-foot :deep(button) { min-height: 44px; } }
</style>
