<!-- @kit gruppe="Layout / Leere Zustände" zweck="Leerer Zustand einer Liste oder Fläche: Icon, Titel, Hinweis und optional ein Aktionsknopf." statt="Leerer Reiter/Tab-Inhalt → LayoutEmptyTab; Hinweisstreifen → UiBanner; Fehlerzeile → UiInlineError" beispiel="<UiEmptyState icon='inbox' title='Keine Einträge' sub='Lege den ersten an.' cta-label='Neu' @cta='create' />" -->
<template>
  <div class="empty" :class="{ compact, card, touch: size === 'touch', tab: size === 'tab', 'tone-success': tone === 'success' }">
    <div class="empty-icon">
      <UiIcon :name="icon" :size="size === 'touch' ? 72 : compact ? 18 : 24" />
    </div>
    <div class="empty-title" :class="compact ? uiText('emphasis') : uiText('title')">{{ title }}</div>
    <p v-if="sub" class="empty-sub" :class="uiText('small')">{{ sub }}</p>
    <div v-if="$slots.actions || ctaLabel" class="empty-actions">
      <UiButton :size="size === 'touch' ? 'touch' : 'sm'" v-if="ctaLabel" @click="emit('cta')">
        <UiIcon v-if="ctaIcon" :name="ctaIcon" :size="size === 'touch' ? 28 : 14" />
        {{ ctaLabel }}
      </UiButton>
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { uiText } from '../../utils/uiTextRoles'

withDefaults(defineProps<{
  icon?: string
  title: string
  sub?: string
  compact?: boolean
  /** Karten-Fläche (Rahmen + Papier-Hintergrund) um den Leerzustand; ohne min-height. */
  card?: boolean
  ctaLabel?: string
  ctaIcon?: string
  /** `tab` = ganzer Tab/Ansicht: Karte, Inhalt mittig, Höhe an den Viewport gebunden (Seite scrollt nie); Grundlage von `LayoutEmptyTab`.
   *  `touch` = Tablet im Stehen: grosses Icon ohne Kachel, Titel/Hinweis gross, Touch-Knopf, füllt den Elternbereich.
   *  `md` = Standard. Grössen überschreibbar über `--empty-icon|-title-size|-sub-size|-gap|-max`.
   *  @deprecated `default` — nutze 'md' (wirkt gleich). */
  size?: 'md' | 'touch' | 'tab' | 'default'
  /** Icon-Farbe (wirkt bei `size="touch"`): `success` = Erfolg/erledigt (`--success`), `neutral` = Standard.
   *  @deprecated `default` — nutze 'neutral'. */
  tone?: 'neutral' | 'success' | 'default'
}>(), {
  size: 'md',
  tone: 'neutral',
  icon: 'forms',
  compact: false,
  card: false,
})

const emit = defineEmits<{ cta: [] }>()
</script>

<style scoped>
.empty {
  padding: var(--space-xxl) var(--space-l);
  display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  /* Standalone-Empty (ganzer Tab leer) füllt die Fläche und zentriert den
     Inhalt vertikal + horizontal in der Bildschirmmitte, statt als kahler
     Text oben links auf der vollen Breite zu kleben. */
  min-height: 70vh;
  flex: 1;
}
.empty.card { min-height: 0; flex: none; background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m); }
.empty.compact { padding: var(--space-l); min-height: 0; flex: none; }
.empty-icon {
  width: 56px; height: 56px;
  border-radius: var(--radius-l);
  background: var(--pri-25);
  color: var(--pri);
  display: flex; align-items: center; justify-content: center;
  margin-bottom: var(--space-s);
}
.empty.compact .empty-icon { width: 44px; height: 44px; }
.empty-title {
  font-family: var(--font-heading);
  letter-spacing: var(--tracking-tight);
  color: var(--neu);
}
.empty-sub {
  color: var(--neu);
  margin: var(--spacing-xs) 0 0;
  max-width: 340px;
}
.empty-actions {
  display: flex; gap: var(--space-xs); margin-top: var(--space-m);
}
/* size="tab": ganzer Tab leer — Karte, mittig, an den Viewport gebunden. */
.empty.tab {
  min-height: 320px; height: calc(100dvh - 220px); max-height: 640px; flex: none;
  background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m);
}
/* size="touch": Tablet im Stehen. Tokens am Elternelement setzbar. */
.empty.touch {
  --empty-fs-title: var(--empty-title-size, max(32px, var(--h-xs)));
  --empty-fs-sub: var(--empty-sub-size, max(28px, var(--p-xl)));
  --empty-lh: 1.15;
  min-height: 0; flex: 1;
  width: 100%; max-width: var(--empty-max, 640px); margin-inline: auto;
  padding: var(--space-xxl) var(--space-l);
  gap: var(--empty-gap, var(--space-m));
}
.empty.touch .empty-icon {
  width: var(--empty-icon, 72px); height: var(--empty-icon, 72px);
  background: none; border-radius: 0; margin: 0;
  color: var(--pri);
}
.empty.touch.tone-success .empty-icon { color: var(--success); }
.empty.touch .empty-title {
  font-size: var(--empty-fs-title);
  font-weight: var(--font-weight-extrabold);
  line-height: var(--empty-lh);
  color: var(--neu);
}
.empty.touch .empty-sub {
  font-size: var(--empty-fs-sub);
  font-weight: var(--font-weight-semibold);
  line-height: var(--lh-normal);
  max-width: none; margin: 0;
  color: var(--neu);
}
.empty.touch .empty-actions { margin-top: var(--space-l); }
</style>
