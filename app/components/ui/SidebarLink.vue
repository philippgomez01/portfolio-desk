<!-- @kit gruppe="Navigation / Sidebar" zweck="Ein Nav-Eintrag der Sidebar mit Icon, Label, Badge und Aktiv-Zustand; als Unteransicht eingerückt (sub)." statt="Eintrag in Listen-Navigation ohne Sidebar → UiNavList" beispiel="<UiSidebarLink to='/kunden' icon='users' label='Kunden' :badge='3' />" -->
<template>
  <component
    :is="tag"
    :to="disabled ? undefined : linkTo"
    :href="disabled ? undefined : linkHref"
    :replace="isRouterLink && replace ? true : undefined"
    :disabled="disabled && isButton ? true : undefined"
    :aria-disabled="disabled ? 'true' : undefined"
    :tabindex="disabled ? -1 : undefined"
    :class="['ui-sidebar-link', { 'active is-active': isActive, 'is-sub': sub, 'is-disabled': disabled }, sub ? uiText('meta') : (isActive ? uiText('nav-active') : uiText('nav'))]"
    :active-class="routeDrivesActive ? (sub ? 'active is-active' : `active is-active ${uiText('nav-active')}`) : undefined"
    :title="collapsedTitle"
    v-bind="$attrs"
    @click="onClick"
  >
    <span v-if="!sub" class="ui-sidebar-link-icon"><UiIcon v-if="icon" :name="icon" :size="18" /></span>
    <span class="ui-sidebar-link-label"><slot>{{ label }}</slot></span>
    <UiCountBadge v-if="badge && typeof badge === 'number'" class="ui-sidebar-link-badge" :count="badge" :max="Infinity" tone="error" />
    <span v-else-if="badge" class="ui-sidebar-link-badge ui-sidebar-link-badge--text" :class="uiText('meta-strong')">{{ badge }}</span>
  </component>
</template>

<script setup lang="ts">
// Ein Sidebar-Nav-Eintrag: Icon + Label + optionale Badge, aktiv-Zustand.
// Rendert als <NuxtLink> (to), <a> (href) oder <button> (weder → @click).
// Ersetzt die per-Tool wiederholten .nav-item/.navlink/.nav-link-Blöcke.
//
// `sub` macht daraus eine UNTERANSICHT der Fläche darüber: eingerückt, ohne
// Icon, mit Führungslinie. Gedacht für Ansichten DERSELBEN Sache (z.B. Blog →
// Übersicht/Recherche/Artikel), die nur erscheinen, solange der übergeordnete
// Punkt aktiv ist. Damit braucht der Inhaltsbereich keine eigene Reiter-Leiste
// und keinen Umschalter mehr — die Navigation bleibt an einem Ort.
// Verschiedene DINGE unter einem Punkt gehören nicht hierher, sondern als
// aufklappbare Sektionen in den Inhalt.
import { computed, useAttrs } from 'vue'
import { uiNavActive, useUiLinkTag } from '../../composables/useUiLinkTag'
import UiCountBadge from './CountBadge.vue'
import { uiText } from '../../utils/uiTextRoles'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  to?: string | Record<string, unknown>
  href?: string
  icon?: string
  label?: string
  /** Zahl/Text-Badge rechts (z.B. ungelesen). 0/leer = keine Badge. */
  badge?: number | string
  /** Manueller Aktiv-Zustand (überschreibt NuxtLink-active-class). */
  active?: boolean
  /** Title-Attribut wenn Sidebar eingeklappt (Label als Tooltip). */
  collapsedTitle?: string
  /** Unteransicht: eingerückt, ohne Icon, mit Führungslinie. */
  sub?: boolean
  /** Nur mit `to`: Navigation ersetzt den History-Eintrag (NuxtLink `replace`), z.B. für Tab-Wechsel per `?tab=`. */
  replace?: boolean
  /** Nicht bedienbar: kein Klick/Navigieren, `aria-disabled`, nicht fokussierbar, gedämpft. `title` bleibt als Tooltip. */
  disabled?: boolean
}>(), {
  // Siehe AppRailLink: ein abwesender Boolean-Prop wird von Vue auf `false`
  // gecastet, nie auf `undefined`. Ohne dieses explizite `undefined` ist
  // `routeDrivesActive` unten permanent false und der Pfad-Fallback tot —
  // Rails mit echten Unterseiten bekämen nie einen aktiven Punkt.
  active: undefined,
})

// Link oder Knopf (composables/useUiLinkTag.ts); gesperrt immer <button>. `href` nach den UiButton-Regeln.
const attrs = useAttrs()
const { tag, isButton, internalHref, anchorHref } = useUiLinkTag(() => ({ to: props.to, href: props.href, disabled: props.disabled, download: 'download' in attrs }), { routeInternalHref: true })
const linkTo = computed(() => props.to || (internalHref.value ? props.href : undefined))
const linkHref = computed(() => (internalHref.value ? undefined : anchorHref.value))
// `replace` und Aktiv-Klasse gelten wie bisher nur für `to`, nicht für eine über den Router geführte `href`.
const isRouterLink = computed(() => !isButton.value && tag.value !== 'a' && !!props.to)
// Klicks gehen an den Aufrufer (@click via $attrs); gesperrt schlucken wir sie
// in der Capture-Phase nicht — der Button ist `disabled`, Browser feuern nichts.
function onClick(e: Event) { if (props.disabled) { e.preventDefault(); e.stopImmediatePropagation() } }
const isActive = computed(() => uiNavActive(props.active, () => false)) // ohne `active`: NuxtLink setzt `active` per active-class

/**
 * Wer bestimmt den Aktiv-Zustand: NuxtLink oder der Aufrufer?
 *
 * NuxtLink matcht nach PFAD-Präfix und ignoriert die Query. Eine Nav, deren
 * Punkte sich nur im `?tab=` unterscheiden, wäre damit komplett aktiv — genau
 * das ist passiert, als Corsario seine Kunden-Nav auf diese Komponente umstellte.
 * Sobald der Aufrufer `active` selbst setzt, ist er die einzige Quelle; ohne
 * `active` bleibt das bequeme Pfad-Matching für Rails mit echten Unterseiten.
 */
const routeDrivesActive = computed(() => props.active === undefined && isRouterLink.value)
</script>

<style scoped>
/* Feste Zeilenhöhe hält die Liste rhythmisch, auch wenn ein Eintrag
   mal ohne Icon kommt. Volle Tinte statt gedämpft (Operator-Entscheid
   2026-08): Icon+Label tragen --neu wie jeder andere Text im Tool.
   Hover/Active sind jetzt die Tool-weiten Zustands-Tokens (Operator-
   Entscheid 2026-08): Hover = 25%-Tinte + Primary-Text, Active = volle
   Fläche + Weiss-Text + Bold — alles animiert über --transition. */
.ui-sidebar-link {
  font-family: var(--font-nav);
  display: flex;
  align-items: center;
  gap: var(--space-s);
  padding: var(--spacing-xs) var(--space-s);
  margin-inline: var(--space-xxs);
  min-height: 34px;
  border-radius: var(--radius-s);
  color: var(--neu);
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color var(--transition), color var(--transition), font-weight var(--transition);
  width: 100%;
  text-align: left;
}
.ui-sidebar-link:hover { background: var(--fill-hover); color: var(--neu); }
.ui-sidebar-link.is-disabled,
.ui-sidebar-link.is-disabled:hover { background: transparent; color: var(--neu-50); cursor: not-allowed; }
.ui-sidebar-link.is-disabled .ui-sidebar-link-icon { color: var(--neu-50); }
.ui-sidebar-link.is-active { background: var(--pri-25); color: var(--pri); }
.ui-sidebar-link-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--neu);
  transition: color var(--transition);
}
/* Icon folgt dem aktiven Zustand mit — sonst bleibt ein grauer/unsichtbarer
   Fleck stehen (active ist jetzt eine SOLIDE Fläche, das Icon MUSS auf
   Weiss wechseln, sonst verschwindet es auf --pri-25). */
.ui-sidebar-link.is-active .ui-sidebar-link-icon { color: var(--pri); }

/* Unteransicht — eingerückt auf Label-Höhe des Punktes darüber (Icon + Gap),
   ohne eigenes Icon, mit Führungslinie. Der aktive Zustand ist ruhiger als beim
   Hauptpunkt: die Linie trägt ihn, keine zweite Fläche. */
.ui-sidebar-link.is-sub {
  padding-left: calc(var(--space-s) + 18px + var(--space-s));
  min-height: 30px;
  position: relative;
}
.ui-sidebar-link.is-sub::before {
  content: "";
  position: absolute;
  left: calc(var(--space-s) + 9px);
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--neu-25); /* neu-line */
}
.ui-sidebar-link.is-sub:hover { background: var(--fill-hover); }
.ui-sidebar-link.is-sub.is-active {
  background: transparent;
  color: var(--pri);
}
.ui-sidebar-link.is-sub.is-active::before { background: var(--pri); width: 2px; }
.ui-sidebar-link-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; flex: 1; }
.ui-sidebar-link-badge {
  flex-shrink: 0;
  padding: 0 5px;
  --ui-count-badge-pad: 5px;
}
/* Text-Badge (badge als String) — keine Zahl, darum nicht UiCountBadge. */
.ui-sidebar-link-badge--text {
  font-family: inherit;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-pill);
  background: var(--error);
  color: var(--sur);
  font-variant-numeric: tabular-nums;
}
</style>
