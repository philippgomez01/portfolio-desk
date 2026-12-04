<!-- @kit gruppe="Navigation / Sidebar" zweck="Kopfzeile der Sidebar: Marke (Bild, Icon oder Initialen), Titel, Meta-Zeile und Aktion für den Kontext (Kunde, Workspace)." beispiel="<UiSidebarHeader title='Muster AG' meta='Kunde seit 2021' icon='building' />" -->
<template>
  <div class="ui-sidebar-header">
    <div class="ui-sidebar-header-mark">
      <img v-if="imageUrl && !imageFailed" :src="imageUrl" :alt="title || ''" loading="lazy" @error="imageFailed = true" />
      <UiIcon v-else-if="icon" :name="icon" :size="13" />
      <span :class="uiText('hint-strong')" v-else>{{ fallbackInitials }}</span>
    </div>

    <div class="ui-sidebar-header-body">
      <div class="ui-sidebar-header-title" :class="uiText('meta-strong')">
        <slot name="title">{{ title }}</slot>
      </div>
      <div v-if="meta || $slots.meta" class="ui-sidebar-header-meta" :class="uiText('hint')">
        <slot name="meta">{{ meta }}</slot>
      </div>
    </div>

    <slot name="action" />
  </div>
</template>

<script setup lang="ts">
/**
 * Kopfzeile einer Sidebar: kleine Marke (Bild, Icon oder Initialen) + Titel,
 * optional eine Meta-Zeile darunter und eine Aktion rechts.
 *
 * Steht für den KONTEXT, in dem die Nav darunter gilt — in Corsario der Kunde, in
 * anderen Tools z.B. Workspace oder Eigentümer. Ersetzt die pro Tool
 * nachgebauten `.client-ctx` / `.workspace-head`-Blöcke.
 *
 * Bild scheitert → Icon → Initialen aus dem Titel. Ohne Fallback bliebe bei
 * einem toten Bild-Link ein leeres Kästchen stehen.
 */
import { computed, ref, watch } from 'vue'
import { uiText } from '../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  title?: string
  /** Zweite Zeile (z.B. aktive Marke, Rolle). */
  meta?: string
  /** Bild-URL der Marke; scheitert es, greift `icon` bzw. Initialen. */
  imageUrl?: string | null
  /** Icon-Name als Fallback, wenn kein Bild vorliegt. */
  icon?: string
}>(), {})

const imageFailed = ref(false)
watch(() => props.imageUrl, () => { imageFailed.value = false })

/** Bis zu zwei Initialen aus dem Titel — letzter Fallback. */
const fallbackInitials = computed(() => {
  const parts = (props.title || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return ''
  return parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
})
</script>

<style scoped>
.ui-sidebar-header {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  padding: var(--spacing-xs) var(--space-s) var(--space-xs);
  margin-inline: var(--space-xxs);
}

.ui-sidebar-header-mark {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border-radius: var(--radius-s);
  background: var(--pri-25);
  color: var(--pri);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
/* Mit Bild trägt die Kachel keine eigene Fläche mehr. */
.ui-sidebar-header-mark:has(img) { background: transparent; }
.ui-sidebar-header-mark img { width: 100%; height: 100%; object-fit: cover; display: block; }

.ui-sidebar-header-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-xxxs);
}
.ui-sidebar-header-title {
  /* Der Kontextname ist eine Überschrift, keine Fliesszeile — Display-Schrift
     wie überall sonst bei Titeln (theme/base.css). */
  font-family: var(--font-heading);
  color: var(--neu);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ui-sidebar-header-meta {
  color: var(--neu);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
