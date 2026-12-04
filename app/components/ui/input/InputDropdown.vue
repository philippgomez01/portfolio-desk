<!-- @kit gruppe="intern" zweck="Teil von UiInput: angedocktes Dropdown unter dem Feld (Combobox-Optionen bzw. Autocomplete-Vorschläge)." -->
<template>
  <Teleport :to="floatingTarget">
    <ul
      v-if="kind === 'suggest' ? open : open && (rows.length || hasCreate || hintText)"
      :id="kind === 'suggest' ? listId : undefined"
      ref="listRef"
      :role="kind === 'suggest' ? 'listbox' : undefined"
      class="ui-input__dropdown combo-dropdown"
      :class="{ 'is-up': up }"
      :style="menuStyle"
      @mousedown.prevent
    >
      <template v-if="kind === 'combo'">
        <template v-for="(opt, i) in rows" :key="opt.value">
          <!-- Group header: render when group changes -->
          <li
            v-if="opt.group && (i === 0 || rows[i - 1]?.group !== opt.group)"
            class="combo-group-header" :class="uiText('hint-strong')"
          >{{ opt.group }}</li>
          <li
            class="combo-option"
            :class="{ 'is-active': i === active, 'is-selected': selected(opt.value), 'has-image': !!opt.image, 'is-disabled': !!opt.disabled }"
            :aria-disabled="opt.disabled || undefined"
            :title="uiInputComboOptionTitle(opt)"
            @click="!opt.disabled && emit('pick', opt.value)"
            @mouseenter="!opt.disabled && emit('hover', i)"
          >
            <img v-if="opt.image" :src="opt.image" :alt="''" loading="lazy" class="combo-thumb" />
            <span v-if="opt.images?.length" class="combo-logos" :class="uiText('small')" aria-hidden="true"><img v-for="(src, k) in opt.images" :key="k" :src="src" alt="" loading="lazy" class="combo-logo" /></span>
            <span v-if="opt.code" class="combo-code" :class="uiText('hint')">{{ opt.code }}</span>
            <!--
              Slot `option` (nur type="combobox"): überschreibt den Text-Bereich jeder Option
              (Label + Meta). Slot-Props: `option` (SelectOption), `active` (boolean),
              `selected` (boolean). Thumb, Code und Check-Icon bleiben ausserhalb.
            -->
            <span v-if="$slots.option" class="combo-slot" :class="uiText('small')">
              <slot name="option" :option="opt" :active="i === active" :selected="selected(opt.value)" />
            </span>
            <span v-else class="combo-text">
              <span class="combo-label" :class="uiText('menu')">{{ opt.label }}</span>
              <span v-if="opt.meta" class="combo-meta" :class="uiText('small')">{{ opt.meta }}</span>
            </span>
            <UiIcon v-if="selected(opt.value)" name="check" :size="13" class="combo-check" />
          </li>
        </template>
        <li
          v-if="hasCreate"
          class="combo-option combo-create"
          :class="{ 'is-active': active === rows.length }"
          @click="emit('create')"
          @mouseenter="emit('hover', rows.length)"
        >
          <UiIcon name="plus" :size="13" />
          <span class="combo-text"><span class="combo-label" :class="uiText('menu')">{{ createText }}</span></span>
        </li>
        <!-- Hinweis (creatable, Suchtext leer): nicht wählbar, Klick = tippen -->
        <li
          v-else-if="hintText"
          class="combo-option combo-create"
          :class="hintAction ? ['is-action', { 'is-active': active === rows.length }] : 'is-hint'"
          @click="emit('hint')"
          @mouseenter="hintAction && emit('hover', rows.length)"
        >
          <UiIcon name="plus" :size="13" />
          <span class="combo-text"><span class="combo-label" :class="uiText('menu')">{{ hintText }}</span></span>
        </li>
      </template>
      <template v-else>
        <li
          v-for="(opt, i) in suggestions"
          :id="`${listId}-${i}`"
          :key="`${opt.value}-${i}`"
          role="option"
          class="combo-option"
          :class="{ 'is-active': i === active }"
          :aria-selected="i === active"
          @click="emit('pick', i)"
          @mouseenter="emit('hover', i)"
        >
          <UiIcon v-if="opt.icon" :name="opt.icon" :size="14" />
          <span class="combo-text">
            <span class="combo-label" :class="uiText('menu')">{{ opt.label }}</span>
            <span v-if="opt.meta" class="combo-meta" :class="uiText('small')">{{ opt.meta }}</span>
          </span>
        </li>
        <li v-if="loading" role="presentation" class="combo-option combo-loading">
          <UiSpinner class="spin" size="sm" tone="inherit" aria-hidden="true" />
          <span class="combo-text"><span class="combo-label" :class="uiText('menu')">Suche…</span></span>
        </li>
      </template>
    </ul>
    <div
      v-else-if="kind === 'combo' && open"
      ref="listRef"
      class="ui-input__dropdown combo-empty"
      :class="[uiText('meta'), { 'is-up': up }]"
      :style="menuStyle"
    >Keine Treffer.</div>
  </Teleport>
</template>

<script setup lang="ts">
// Teil von UiInput: das nach <body> teleportierte Dropdown unter dem Feld. Zwei Arten auf demselben Look:
// `combo` = Optionen der Combobox (Gruppen, Bilder, Code, Erstellen-/Hinweis-Zeile, «Keine Treffer.»),
// `suggest` = Freitext-Vorschläge (listbox mit ids für aria-activedescendant, Lade-Zeile).
// Zustand (offen, aktive Zeile, Position) hält der Aufrufer; hier nur Darstellung + Klick/Hover melden.
import { ref } from 'vue'
import type { CSSProperties } from 'vue'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { uiInputComboOptionTitle } from '../../../utils/uiInputCombo'
import type { SelectOption, SuggestOption } from './Input.vue'
import { uiText } from '../../../utils/uiTextRoles'

withDefaults(defineProps<{
  /** `combo` = Combobox-Optionen, `suggest` = Autocomplete-Vorschläge. */
  kind: 'combo' | 'suggest'
  /** Liste sichtbar (combo: zusätzlich «Keine Treffer.», wenn nichts passt). */
  open?: boolean
  /** Position/Grösse aus useAnchoredFloating. */
  menuStyle?: CSSProperties
  /** Nach oben aufgeklappt. */
  up?: boolean
  /** Aktive Zeile (Tastatur/Hover); combo: Index `rows.length` = Erstellen-/Hinweis-Zeile. */
  active?: number
  /** combo: gefilterte Optionen. */
  rows?: SelectOption[]
  /** combo: ist der Wert gewählt? */
  selected?: (v: string | number) => boolean
  /** combo: Erstellen-Zeile zeigen (eingetippter Suchtext ist übernehmbar). */
  hasCreate?: boolean
  /** combo: Text der Erstellen-Zeile. */
  createText?: string
  /** combo: Text der Hinweis-Zeile (leer = keine). */
  hintText?: string
  /** combo: Hinweis-Zeile ist eine wählbare Aktion. */
  hintAction?: boolean
  /** suggest: Vorschläge. */
  suggestions?: SuggestOption[]
  /** suggest: id der Liste (Zeilen: `${listId}-${i}`). */
  listId?: string
  /** suggest: «Suche…»-Zeile mit Spinner. */
  loading?: boolean
}>(), {
  menuStyle: () => ({}),
  active: -1,
  rows: () => [],
  selected: () => false,
  createText: '',
  hintText: '',
  suggestions: () => [],
  listId: '',
})

const emit = defineEmits<{
  /** combo: Optionswert; suggest: Index des Vorschlags. */
  pick: [v: string | number]
  hover: [index: number]
  create: []
  hint: []
}>()

defineSlots<{
  option?: (p: { option: SelectOption; active: boolean; selected: boolean }) => unknown
}>()

const floatingTarget = useFloatingTarget()
const listRef = ref<HTMLElement | null>(null)

defineExpose({ el: listRef })
</script>

<style scoped>
/* Lade-Spinner der Vorschläge (wie im Status-Icon von UiInput) */
.spin { display: block; }

/* Teleportiert nach <body>; position/left/top|bottom/min-width/max-height/z-index
   kommen inline aus useAnchoredFloating. */
.combo-dropdown {
  /* Allow dropdown to grow wider than the input for media-rich options
     (thumbnails + multi-line metadata) — capped so it never overflows the
     viewport on narrow forms. */
  max-width: min(440px, 92vw);
  width: max-content;
  margin: 0;
  padding: var(--space-xxs);
  list-style: none;
  background: var(--sur);
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-m);
  max-height: 360px;
  overflow-y: auto;
  box-shadow: var(--shadow-l);
  border-color: var(--pri);
}
.combo-empty {
  box-shadow: var(--shadow-l);
  border-color: var(--pri);
  padding: 10px 14px;
  background: var(--sur);
  border: 1px solid var(--neu-50);
  border-radius: var(--radius-m);
  color: var(--neu);
}

.combo-group-header {
  padding: var(--spacing-xs) 10px 3px;
  text-transform: uppercase;
  letter-spacing: var(--tracking-wider);
  color: var(--neu);
  pointer-events: none;
  user-select: none;
}
.combo-group-header:not(:first-child) {
  margin-top: var(--space-xxs);
  border-top: 1px solid var(--neu-25);
  padding-top: var(--space-xs);
}

.combo-option {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: var(--space-xs) 10px;
  border-radius: 6px;
  cursor: pointer;
  color: var(--neu);
}
.combo-option:hover,
.combo-option.is-active { background: var(--fill-hover); color: var(--neu); }
/* Erstellen-/Hinweis-Zeile: bleibt unten im scrollenden Dropdown sichtbar */
.combo-dropdown { scroll-padding-bottom: 44px; }
.combo-option.combo-create {
  position: sticky;
  bottom: 0;
  z-index: 1;
  margin: var(--space-xxs) calc(-1 * var(--space-xxs)) calc(-1 * var(--space-xxs));
  border-radius: 0 0 calc(var(--radius-m) - 1px) calc(var(--radius-m) - 1px);
  border-top: 1px solid var(--neu-25);
  background: var(--sur);
}
.combo-option.combo-create:hover:not(.is-hint),
.combo-option.combo-create.is-active {
  background: linear-gradient(var(--fill-hover), var(--fill-hover)) var(--sur);
}
.combo-option.is-action { color: var(--pri); }
.combo-option.is-hint { color: var(--neu); font-style: italic; }
.combo-option.is-selected { color: var(--pri); }

.combo-code {
  font-family: var(--font-code);
  color: var(--neu);
  text-transform: uppercase;
  width: 28px;
  flex-shrink: 0;
}
.combo-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-xxxs);
}
.combo-slot {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--space-xs);
}
.combo-label {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.combo-option.has-image .combo-label {
  white-space: normal;
  word-break: break-word;
}
.combo-meta {
  color: var(--neu);
  font-family: inherit;
}
.combo-option.is-disabled,
.combo-option.is-disabled:hover { opacity: 0.45; cursor: not-allowed; background: transparent; color: var(--neu); }
.combo-logos { display: inline-flex; align-items: center; flex-shrink: 0; }
.combo-logo { width: 18px; height: 18px; border-radius: 50%; object-fit: cover; background: var(--sur); box-shadow: 0 0 0 1.5px var(--sur); }
.combo-logo + .combo-logo { margin-left: -6px; }
.combo-loading { cursor: default; color: var(--neu); }
.combo-loading:hover { background: transparent; color: var(--neu); }
.combo-check { flex-shrink: 0; color: var(--pri); }

.combo-option.has-image {
  padding: var(--space-xs) 10px;
  align-items: flex-start;
}
.combo-thumb {
  width: 96px;
  height: 54px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
  background: var(--bg-base);
}
</style>
