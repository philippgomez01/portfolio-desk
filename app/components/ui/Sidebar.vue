<!-- @kit gruppe="Navigation / Sidebar" zweck="Seitenleiste eines Tools für Hauptnavigation und Unteransichten; mobil als Sheet (mobile=sheet)." statt="Schmale Icon-Leiste → UiAppRail; Tool-Wechsel → UiToolRail; Reiter im Inhalt → UiTabs" beispiel="<UiSidebar mobile='sheet'><template #top><UiSidebarHeader title='Projekt' /></template><UiSidebarLink to='/' icon='home' label='Start' /></UiSidebar>" -->
<template>
  <aside
    class="ui-sidebar"
    :class="{ 'is-collapsed': collapsed, 'mobile-sheet': mobile === 'sheet', 'is-sheet-open': sheetOpen }"
    :style="{ '--sidebar-w': width + 'px' }"
    @click="onClick"
  >
    <!-- ui-kit: ok — Kit-interne Kontext-Zeile (nur mobile="sheet", ≤720px) -->
    <button
      v-if="mobile === 'sheet'"
      type="button"
      class="ui-sidebar-context-trigger"
      :aria-expanded="sheetOpen"
      @click.stop="nav.toggle('context')"
    >
      <span class="ui-sidebar-context-label"><slot name="mobile-label">{{ mobileLabel }}</slot></span>
      <UiIcon name="chevron-down" :size="16" />
    </button>
    <div class="ui-sidebar-body">
      <div v-if="mobile === 'sheet'" class="ui-sidebar-sheet-head">
        <span class="ui-sidebar-sheet-title"><slot name="mobile-label">{{ mobileLabel }}</slot></span>
        <UiIconButton icon="x" title="Schliessen" @click.stop="nav.close()" />
      </div>
      <div v-if="$slots.brand" class="ui-sidebar-head">
        <slot name="brand" />
      </div>
      <slot name="top" />
      <nav class="ui-sidebar-nav">
        <slot />
      </nav>
      <div v-if="$slots.foot" class="ui-sidebar-foot">
        <slot name="foot" />
      </div>
    </div>
    <Teleport v-if="mobile === 'sheet'" to="body">
      <div v-if="sheetOpen" class="ui-sidebar-scrim" aria-hidden="true" @click="nav.close()" />
    </Teleport>
  </aside>
</template>

<script setup lang="ts">
// Geteilte Sidebar-Rail (Desktop). Fixe Breite, Flex-Spalte, voll hoch.
// Slots: #brand (oben), #top (Switcher/Modeselect), default (Nav-Links),
// #foot (Konto/Sekundär-Nav, unten angedockt).
//
// Mobile (≤720px, docs/navigation-konzept.md): als E2-Kontext-Navigation
// `mobile="sheet"` setzen — dann steht statt der Spalte eine Kontext-Zeile
// unter der Kopfzeile (`mobile-label` bzw. #mobile-label: aktuelles Objekt /
// aktuelle Unterseite), Tipp öffnet die komplette Sidebar als Bottom-Sheet.
// Schliesst bei Link-Klick, Routenwechsel, Escape, Scrim. Ohne `mobile`
// bleibt das bisherige Verhalten (Tool blendet die Spalte selbst aus).
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  collapsed?: boolean
  width?: number
  mobile?: 'sheet'
  mobileLabel?: string
}>(), {
  collapsed: false,
  width: 244,
  mobile: undefined,
  mobileLabel: 'Navigation',
})

const nav = useUiMobileNav()
useUiMobileNavLifecycle()
const sheetOpen = computed(() => props.mobile === 'sheet' && nav.isOpen('context'))

function onClick(e: MouseEvent) {
  if (sheetOpen.value && (e.target as HTMLElement | null)?.closest('a')) nav.close()
}
</script>

<style scoped>
.ui-sidebar {
  width: var(--sidebar-w, 244px);
  flex-shrink: 0;
  height: calc(100vh - var(--topbar-h, 48px));
  position: sticky;
  top: var(--topbar-h, 48px);
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  padding: var(--space-s) var(--space-xs);
  background: var(--sur);
  border-right: 1px solid var(--neu-25);
  transition: width var(--transition);
}
.ui-sidebar.is-collapsed { width: 64px; }
/* Desktop: Wrapper ist layout-neutral, Kinder bleiben Flex-Items der Spalte. */
.ui-sidebar-body { display: contents; }
.ui-sidebar-context-trigger,
.ui-sidebar-sheet-head,
.ui-sidebar-scrim { display: none; }

.ui-sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xs);
  padding: var(--spacing-xs) var(--space-xs) var(--space-s);
  min-height: 44px;
}
.ui-sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}
.ui-sidebar-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: var(--space-s);
  border-top: 1px solid var(--neu-25);
}

/* Collapsed: Labels + Chrome der Kinder ausblenden (UiSidebarLink liest das). */
.ui-sidebar.is-collapsed :deep(.ui-sidebar-link-label),
.ui-sidebar.is-collapsed :deep(.ui-sidebar-label) { display: none; }
.ui-sidebar.is-collapsed :deep(.ui-sidebar-link) { justify-content: center; }
/* Unteransichten leben von Einrückung und Label — in der Symbol-Rail gibt es
   beides nicht, dort wären sie ununterscheidbare Punkte. */
.ui-sidebar.is-collapsed :deep(.ui-sidebar-link.is-sub) { display: none; }
/* Kopfzeile schrumpft auf die Marke; Titel, Meta und Aktion haben keinen Platz. */
.ui-sidebar.is-collapsed :deep(.ui-sidebar-header) { justify-content: center; }
.ui-sidebar.is-collapsed :deep(.ui-sidebar-header-body) { display: none; }

@media (max-width: 720px) {
  /* Kontext-Zeile statt Spalte. */
  .ui-sidebar.mobile-sheet {
    width: auto;
    height: auto;
    padding: 0;
    gap: 0;
    top: var(--topbar-h, 48px);
    border-right: none;
    border-bottom: 1px solid var(--neu-25);
    z-index: calc(var(--z-sidebar-overlay, 90) + 1);
  }
  .ui-sidebar.mobile-sheet .ui-sidebar-context-trigger {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-xs);
    width: 100%;
    min-height: 44px;
    padding: var(--spacing-xs) var(--space-m);
    border: none;
    background: var(--sur);
    color: var(--neu);
    font: inherit;
    font-weight: var(--font-weight-semibold);
    text-align: left;
    cursor: pointer;
  }
  .ui-sidebar-context-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ui-sidebar.mobile-sheet .ui-sidebar-body { display: none; }

  /* Bottom-Sheet mit dem vollen Sidebar-Inhalt. */
  .ui-sidebar.mobile-sheet.is-sheet-open .ui-sidebar-body {
    display: flex;
    flex-direction: column;
    gap: var(--spacing-xs);
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: min(80vh, calc(100vh - var(--topbar-h, 48px)));
    overflow-y: auto;
    padding: var(--spacing-xs) var(--space-m) calc(var(--space-m) + var(--safe-bottom));
    background: var(--sur);
    border-radius: var(--radius-l) var(--radius-l) 0 0;
    box-shadow: var(--shadow-l);
  }
  .ui-sidebar.mobile-sheet .ui-sidebar-sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--spacing-xs) 0;
  }
  .ui-sidebar-sheet-title { font-weight: var(--font-weight-semibold); }
  .ui-sidebar.mobile-sheet .ui-sidebar-nav { overflow: visible; flex: none; }
  .ui-sidebar-scrim {
    display: block;
    position: fixed;
    inset: 0;
    background: var(--media-scrim);
    z-index: var(--z-sidebar-overlay, 90);
  }
}
</style>
