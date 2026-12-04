<!-- @kit gruppe="Layout / Seitenstruktur" zweck="Titelzeile für einen Abschnitt innerhalb einer Seite: Titel, optional Zurück-Link, Aktionen rechts." statt="Ganze Seite im Main-Bereich → UiPage title; Zwischenüberschrift mit Zähler/Linie → UiSectionHeader; Hero-Kopf → LayoutPageHero" beispiel="<UiPageHeader title='Rechnungen' subtitle='Offen und bezahlt'><template #action><UiButton>Neu</UiButton></template></UiPageHeader>" -->
<template>
  <header class="ui-page-header ph">
    <div class="ph-l">
      <UiBackLink v-if="back" :to="back.to" :label="back.label" />
      <h1 :class="uiText('title-page')">{{ title }}</h1>
    </div>
    <div class="ph-r"><slot name="action" /></div>
  </header>
</template>

<script setup lang="ts">
import UiBackLink from './BackLink.vue'
import { uiText } from '../../utils/uiTextRoles'

/** `subtitle` is accepted but no longer rendered — clear titles + UX over explanatory text. */
defineProps<{
  title: string
  subtitle?: string | null
  /** Zurück-Link mit Pfeil über dem Titel. */
  back?: { to: string; label: string }
}>()
</script>

<style scoped>
.ph { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 22px; min-height: var(--ctl-m, 42px); }
.ph-l { min-width: 0; flex: 1; }
.ph-l h1 { margin: 0; font-family: var(--font-heading); letter-spacing: var(--tracking-tight); }
.ph-r { display: flex; align-items: center; gap: var(--space-xs); flex-shrink: 0; }
</style>
