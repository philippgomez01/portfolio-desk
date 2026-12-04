<!-- @kit gruppe="Layout / Seitenstruktur" zweck="Standard-Wrapper jeder Seite im Main-Bereich: Titelleiste, Aktionen, Breite und Innenabstand." statt="Abschnitt innerhalb der Seite → UiPageHeader bzw. UiSectionHeader; Kopf mit Bild/Hero → LayoutPageHero. Nie eigenes Padding oder h1." geruest="1" beispiel="<UiPage title='Rechnungen'> … </UiPage>" -->
<template>
  <section class="ui-page" :class="[`ui-page--${width}`, { 'is-flush': flush, 'is-bare': bare }]">
    <h1 v-if="bare" class="ui-page-sr">{{ title }}</h1>
    <div v-if="$slots.above && !bare" class="ui-page-above"><slot name="above" /></div>
    <header v-if="!bare" class="ui-page-head" :class="{ 'is-sticky': stickyHeader }">
      <div class="ui-page-bar">
        <div class="ui-page-title">
          <slot name="title-prefix" />
          <h1 :class="uiText('title-page')">{{ title }}</h1>
          <slot name="title-suffix" />
        </div>
        <div v-if="$slots.actions" class="ui-page-actions"><slot name="actions" /></div>
      </div>
      <div v-if="subtitle || $slots.subtitle" class="ui-page-subtitle" :class="uiText('small')"><slot name="subtitle">{{ subtitle }}</slot></div>
      <div v-if="$slots.toolbar" class="ui-page-toolbar"><slot name="toolbar" /></div>
    </header>
    <div class="ui-page-body"><slot /></div>
    <footer v-if="$slots.footer && !bare" class="ui-page-foot"><slot name="footer" /></footer>
  </section>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

/**
 * UiPage — der Standard-Seitenwrapper für den Hauptinhalt (innerhalb von UiAppShell, rechts von Rail/Sidebar).
 * Hierarchie-agnostisch: gleiche Leiste für Haupt-, Unter- und Unter-Unterseiten; den Weg dorthin zeigt die Sidebar (kein Zurück-Link).
 * Gibt Innenabstand, Maximalbreite, Titelleiste (Titel, Aktionen) und Inhaltsbereich vor.
 * Tools liefern nur `title` und per Slot die Buttons — kein eigenes Seiten-Padding, kein eigener h1.
 *
 *   <UiPage title="Mieter">
 *     <template #actions><UiButton variant="primary">Neu</UiButton></template>
 *     <template #subtitle>…</template>               (optional, statt der Prop `subtitle`)
 *     <template #above><UiBackLink … /></template>   (optional, über der Titelleiste)
 *     <template #toolbar><UiTabs … /></template>
 *     …Inhalt…
 *   </UiPage>
 */
withDefaults(defineProps<{
  title: string
  /** Zeile unter der Titelleiste (Beschreibung, Stand, Nummer); reicher Inhalt per Slot `subtitle`. */
  subtitle?: string
  /** Inhaltsbreite: narrow 720 · default 1120 · wide 1440 · full (ohne Limit, z.B. Tabellen/Kanban). */
  width?: 'narrow' | 'default' | 'wide' | 'full'
  /** Titelleiste bleibt beim Scrollen unter der TopBar stehen. */
  stickyHeader?: boolean
  /** Kein Innenabstand (Vollflächen wie Karte/Chat/Editor); Titelleiste behält ihren Abstand. */
  flush?: boolean
  /** Vollfläche (Editor/Workbench): keine Titelleiste (Titel nur `sr-only`), kein Innenabstand, keine Maximalbreite; füllt die Höhe unter TopBar (und über der Bottom-Bar), Inhalt scrollt selbst. */
  bare?: boolean
}>(), { width: 'default' })
</script>

<style scoped>
.ui-page {
  --_max: var(--page-max-w, 1120px);
  box-sizing: border-box;
  width: 100%;
  max-width: var(--_max);
  margin-inline: auto;
  padding: var(--page-pad-y, var(--space-l)) var(--page-pad-x, var(--space-xl));
  display: flex;
  flex-direction: column;
  gap: var(--space-l);
  min-width: 0;
}
.ui-page--narrow { --_max: var(--page-max-w-narrow, 720px); }
.ui-page--wide { --_max: var(--page-max-w-wide, 1440px); }
.ui-page--full { --_max: none; }
.ui-page.is-flush { padding-inline: 0; padding-bottom: 0; }
.ui-page.is-flush .ui-page-head { padding-inline: var(--page-pad-x, var(--space-xl)); }

.ui-page.is-bare {
  max-width: none;
  margin-inline: 0;
  padding: 0;
  gap: 0;
  height: calc(100dvh - var(--topbar-h, 0px) - var(--bottomnav-h, 0px));
  min-height: 0;
  overflow: hidden;
}
.ui-page.is-bare .ui-page-body { gap: 0; min-height: 0; overflow: hidden; }
.ui-page-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }

.ui-page-above { min-width: 0; margin-bottom: calc(var(--space-xs) * -1); }
.ui-page-above :deep(.ui-backlink) { margin-bottom: 0; }
.ui-page-head { display: flex; flex-direction: column; gap: var(--space-xs); min-width: 0; }
.ui-page-head.is-sticky {
  position: sticky;
  top: var(--topbar-h, 48px);
  z-index: var(--z-rail, 10);
  background: var(--bg-base);
  padding-block: var(--space-xs);
  margin-block: calc(var(--space-xs) * -1);
}
.ui-page-bar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-m); min-height: var(--ctl-m, 42px); }
.ui-page-title { display: flex; align-items: center; gap: var(--space-s); min-width: 0; flex: 1; }
.ui-page-title h1 {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  /* Schrift, Grösse, Zeilenhöhe, Laufweite, Gewicht: Text-Rolle `title-page` (Tool ordnet sie einer Stufe zu) */
  color: var(--neu);
}
.ui-page-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: var(--space-xs); flex-shrink: 0; }
.ui-page-subtitle { margin: 0; min-width: 0; color: var(--neu); }
.ui-page-toolbar { display: flex; align-items: center; gap: var(--space-xs); min-width: 0; }
.ui-page-body { display: flex; flex-direction: column; gap: var(--space-l); min-width: 0; flex: 1; }
.ui-page-foot { display: flex; justify-content: flex-end; gap: var(--space-xs); }

@media (max-width: 720px) {
  .ui-page { padding: var(--space-m); gap: var(--space-m); }
  .ui-page.is-bare { padding: 0; gap: 0; }
  .ui-page.is-flush { padding-inline: 0; }
  .ui-page.is-flush .ui-page-head { padding-inline: var(--space-m); }
  .ui-page-bar { flex-wrap: wrap; }
  .ui-page-title h1 { font-size: var(--p-xxl); }
  .ui-page-actions { flex: 1 1 100%; justify-content: flex-start; }
  .ui-page-head.is-sticky { top: var(--topbar-h, 44px); }
  .ui-page-body { gap: var(--space-m); }
}
</style>
