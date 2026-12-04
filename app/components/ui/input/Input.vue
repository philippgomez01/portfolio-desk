<!-- @kit gruppe="Inputs / Textfelder" zweck="Standard-Feld mit Floating-Label: Text, Zahl, Passwort, Textarea, Select, Combobox, Datum/Zeit, Farbe, Liste." statt="Betrag/Prozent → UiInputMoney; IBAN → UiInputIban; wenige Optionen als Pillen → UiInputSegmentedPicker; Ja/Nein → UiInputSwitch oder UiInputCheckbox" beispiel="<UiInput v-model='email' type='email' label='E-Mail' required :error='emailError' />" -->
<template>
  <!-- type="list": Liste von Texten (v-model string[]) — eigene Komponente auf dem Raster der settle-Zeile. -->
  <UiInputListField
    v-if="type === 'list'"
    v-bind="$attrs"
    :model-value="(Array.isArray(modelValue) ? modelValue : modelValue ? [String(modelValue)] : [])"
    :label="label" :info="info" :placeholder="placeholder" :required="required" :disabled="disabled"
    :settle="settle" :copyable="copyable" :linkable="linkable" :layout="layout" :rows="rows" :error="error" :hint="hint"
    :add-label="addLabel" :multiline="multiline" :item-type="itemType" :add-on-enter="addOnEnter"
    @update:model-value="(v: string[]) => emit('update:modelValue', v)"
  />

  <!-- Settled / read-first mode: `settle` fields collapse to a compact label+value
       row (edit-pencil + optional copy) once they have a value and lose focus.
       Click the row or the pencil to expand back to the real control. Only the
       collapsed↔expanded pair ever actually swaps at runtime (`type` is static
       per usage). Kein Crossfade: der Wechsel ist sofort, im fr-row-Modus bleiben
       Höhe/Textposition identisch, nur der Rahmen des Felds blendet ein. -->
  <InputSettleRow v-else-if="collapsed">
    <template v-if="$slots['settle-actions']" #settle-actions><slot name="settle-actions" /></template>
  </InputSettleRow>

  <!-- Combobox mode: searchable / multi-select with custom dropdown (Feld: InputCombobox, Chips: InputComboChips) -->
  <div
    v-else-if="type === 'combobox'"
    v-bind="$attrs"
    :class="['field', 'combo-field', sizeClass, { 'has-error': !!error, 'is-disabled': disabled, 'is-multi': multi, 'fr-row': isRow }]"
  >
    <span v-if="!isFloating && (label || $slots['label-suffix'] || $slots['label'])" class="label-row" @click="comboPart?.focus()">
      <slot name="label">
        <UiInputLabel :label="label" :required="required" :info="info" />
      </slot>
      <slot name="label-suffix" />
    </span>

    <InputCombobox ref="comboPart">
      <template v-if="$slots.option" #option="o"><slot name="option" v-bind="o" /></template>
    </InputCombobox>

    <InputComboChips v-if="multi && (modelValue as string[])?.length" :values="(modelValue as string[])" :options="options" :disabled="disabled" @remove="removeChip" />

    <span v-if="error" class="msg msg--error" :class="uiText('meta')">{{ error }}</span>
    <span v-else-if="hint" class="msg msg--hint" :class="uiText('meta')">{{ hint }}</span>
  </div>

  <!-- Date picker, kompakt: Inline-Zelle ohne Feld-Shell (Listen/Tabellen) -->
  <UiInputDatePicker
    v-else-if="compact && (type === 'date' || type === 'month' || type === 'datetime-local' || type === 'time')"
    compact
    bare
    :model-value="(modelValue as string | null)"
    :precision="type === 'month' ? 'month' : type === 'datetime-local' ? 'datetime' : type === 'time' ? 'time' : 'day'"
    :disabled="disabled"
    :min-date="($attrs.min as string | undefined)"
    :max-date="($attrs.max as string | undefined)"
    @update:model-value="onDatePicked"
  >
    <template v-if="$slots.trigger" #trigger="slotProps"><slot name="trigger" v-bind="slotProps" /></template>
  </UiInputDatePicker>

  <!-- Date picker: custom calendar popover, same field shell as standard -->
  <div
    v-else-if="type === 'date' || type === 'month' || type === 'datetime-local' || type === 'time'"
    :class="['field', sizeClass, { 'has-error': !!error, 'is-disabled': disabled, 'fr-row': isRow }]"
  >
    <span v-if="!isFloating && (label || $slots['label-suffix'] || $slots['label'])" class="label-row">
      <slot name="label">
        <UiInputLabel :label="label" :required="required" :info="info" />
      </slot>
      <slot name="label-suffix" />
    </span>
    <div class="wrap-shell" :class="{ 'is-floating': isFloating, 'is-autofilled': autoOn }">
    <UiInputDatePicker
      :autofilled-title="autoOn ? autoTitle : undefined"
      :check-title="(autoConfirmedOn || validOn) && !error ? markCheckTitle : undefined"
      :check-clickable="autoConfirmedOn"
      @confirm-autofill="emit('confirm-autofill')"
      :model-value="(modelValue as string | null)"
      :precision="type === 'month' ? 'month' : type === 'datetime-local' ? 'datetime' : type === 'time' ? 'time' : 'day'"
      :disabled="disabled"
      :error="error"
      :placeholder="placeholder"
      :min-date="($attrs.min as string | undefined)"
      :max-date="($attrs.max as string | undefined)"
      @update:model-value="onDatePicked"
    />
    <InputFloatingLabel v-if="isFloating" :label="label" :required="required" :info="info" raised />
    </div>
    <span v-if="error" class="msg msg--error" :class="uiText('meta')">{{ error }}</span>
    <span v-else-if="hint" class="msg msg--hint" :class="uiText('meta')">{{ hint }}</span>
  </div>

  <!-- Standard input / select / textarea / email modes -->
  <label
    v-else
    :class="['field', sizeClass, { 'has-error': !!error, 'is-disabled': disabled, 'fr-row': isRow }]"
    :for="fieldId"
  >
    <!-- Non-floating fallback label row: used when a left adornment/label-suffix/
         label slot is present — the floating label would collide with the left
         icon/select, or can't represent custom rich label content. -->
    <span v-if="!isFloating && (label || $slots['label-suffix'] || $slots['label'])" class="label-row">
      <slot name="label">
        <UiInputLabel :label="label" :required="required" :info="info" />
      </slot>
      <slot name="label-suffix" />
    </span>

    <div class="wrap-shell" :class="{ 'is-floating': isFloating, 'wrap-shell--select': type === 'select', 'is-autofilled': autoOn }">
      <div ref="suggestAnchorRef" class="wrap" :class="wrapClass">
        <InputAffixSelect
          v-if="hasPrefixSelect"
          side="left"
          :options="prefixSelectOptions"
          :value="prefixSelectValue"
          @pick="(v: string) => emit('update:prefixSelectValue', v)"
        />
        <div v-else-if="hasPrefix" class="adornment adornment--left" :class="uiText('large')">
          <slot name="prefix">{{ prefix }}</slot>
        </div>
        <div v-else-if="hasIconAdornment" class="adornment adornment--left adornment--icon" :class="uiText('large')">
          <UiIcon :name="effectiveIcon!" :size="14" />
        </div>

        <textarea
          v-if="type === 'textarea'"
          :id="fieldId"
          ref="ctrlRef"
          class="ctrl" :class="uiText('value')"
          :value="(modelValue as string) ?? ''"
          :placeholder="stdPlaceholder(placeholder)"
          :required="required"
          :disabled="disabled"
          :rows="rows"
          :autocomplete="effectiveAutocomplete"
          :aria-invalid="!!error || undefined"
          v-bind="{ ...noAutofillData, ...$attrs }"
          @input="(e: Event) => emitValue((e.target as HTMLTextAreaElement).value)"
          @change="onChangeStd"
          @blur="onBlurStd"
          @focus="onFocusStd"
        />

        <select
          v-else-if="type === 'select'"
          :id="fieldId"
          ref="ctrlRef"
          class="ctrl" :class="uiText('value')"
          :value="modelValue ?? ''"
          :required="required"
          :disabled="disabled"
          :aria-invalid="!!error || undefined"
          v-bind="$attrs"
          @change="(e: Event) => emitValue((e.target as HTMLSelectElement).value, { immediate: true })"
          @blur="onBlurStd"
          @focus="onFocusStd"
        >
          <slot>
            <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </slot>
        </select>

        <!-- color: Swatch (öffnet den Kit-Picker) + editierbares Hex-Feld, im Standard-Feldrahmen (InputColorControl) -->
        <InputColorControl
          v-else-if="type === 'color'"
          :id="fieldId"
          ref="colorPart"
          :value="modelValue"
          :label="label"
          :disabled="disabled"
          :required="required"
          :error="error"
          :alpha="alpha"
          :swatches="swatches"
          :palette="palette"
          :palette-label="paletteLabel"
          :tint-backdrop="tintBackdrop"
          :input-attrs="$attrs"
          @value="(v: string) => emitValue(v)"
          @commit="(v: string) => emitValue(v, { immediate: true })"
          @pick-palette="(p: UiColorPalettePick) => emit('pick-palette', p)"
          @focus="onFocusStd"
          @blur="onBlurStd"
        />

        <!-- email prefix mode: user types local-part only -->
        <input
          v-else-if="emailPrefixActive"
          :id="fieldId"
          ref="ctrlRef"
          class="ctrl" :class="uiText('value')"
          type="text"
          :value="emailPrefix"
          :placeholder="stdPlaceholder(prefixPlaceholder)"
          :required="required"
          :disabled="disabled"
          :autocomplete="effectiveAutocomplete"
          :aria-invalid="!!error || undefined"
          v-bind="{ ...noAutofillData, ...$attrs }"
          @input="onPrefixInput"
          @blur="onBlurStd"
          @focus="onFocusStd"
        />

        <input
          v-else
          :id="fieldId"
          ref="ctrlRef"
          class="ctrl" :class="uiText('value')"
          :type="nativeSearchType ?? (type === 'email' ? 'email' : type === 'url' ? 'text' : type)"
          :inputmode="type === 'url' ? 'url' : undefined"
          :autocapitalize="type === 'url' ? 'off' : undefined"
          :spellcheck="type === 'url' ? false : undefined"
          :value="modelValue ?? ''"
          :placeholder="stdPlaceholder(type === 'email' && freePlaceholder ? freePlaceholder : placeholder)"
          :required="required"
          :disabled="disabled"
          :readonly="suggestSheetMode || undefined"
          :autocomplete="suggestEnabled && !noAutofillActive ? 'off' : effectiveAutocomplete"
          :aria-invalid="!!error || undefined"
          :role="suggestEnabled ? 'combobox' : undefined"
          :aria-autocomplete="suggestEnabled ? 'list' : undefined"
          :aria-expanded="suggestEnabled ? suggestOpen : undefined"
          :aria-controls="suggestEnabled && suggestOpen ? suggestListId : undefined"
          :aria-activedescendant="suggestEnabled && suggestOpen && suggestState.active >= 0 ? `${suggestListId}-${suggestState.active}` : undefined"
          v-bind="{ ...noAutofillData, ...$attrs }"
          @input="onInput"
          @keydown="onStdKeydown"
          @click="onSuggestClick"
          @change="onChangeStd"
          @blur="onBlurStd"
          @focus="onFocusStd"
        />

        <!-- Touch/schmal: Autocomplete als Bottom-Sheet (Suchfeld oben, Treffer darunter) -->
        <ComboSheet
          v-if="suggestSheetMode"
          :open="suggestSheetOpen"
          :title="label || placeholder"
          :rows="suggestSheetRows"
          :query="String(modelValue ?? '')"
          :search-placeholder="placeholder || 'Suchen…'"
          :loading="suggestLoading"
          free-text
          autofocus-search
          @update:query="emitValue($event)"
          @pick="suggestSheetPick"
          @close="closeSuggestSheet"
        />

        <!-- Autocomplete-Vorschläge (suggestions): Dropdown wie Combobox, nach <body> teleportiert -->
        <InputDropdown
          v-if="suggestEnabled && !suggestSheetMode"
          ref="suggestDropdown"
          kind="suggest"
          :open="suggestOpen"
          :list-id="suggestListId"
          :menu-style="suggestMenuStyle"
          :up="suggestPlacement === 'top'"
          :active="suggestState.active"
          :suggestions="suggestions"
          :loading="suggestLoading"
          @pick="(i: string | number) => sug.pick(Number(i))"
          @hover="(i: number) => sug.act({ type: 'hover', index: i })"
        />

        <!-- suffix, Marke, Speicher-Status, Aktion -->
        <InputAffixEnd
          :has-suffix-select="hasSuffixSelect"
          :has-suffix="hasSuffix"
          :email-prefix="emailPrefixActive"
          :domain="effectiveDomain"
          :has-action="hasAction"
          :has-action-button="hasActionButton"
          @toggle-email="toggleEmailMode"
        >
          <template v-if="$slots.suffix" #suffix><slot name="suffix" /></template>
          <template v-if="$slots.action" #action><slot name="action" /></template>
        </InputAffixEnd>
      </div>

      <!-- floating label: sits centered like a placeholder when empty+unfocused,
           rises onto the border line (with a background patch cutting the border)
           once focused or filled — mirrors the Webflow fieldset/legend notch look. -->
      <InputFloatingLabel v-if="isFloating" :label="label" :required="required" :info="info" :raised="floatRaised" />
    </div>

    <span v-if="error" class="msg msg--error" :class="uiText('meta')">{{ error }}</span>
    <span v-else-if="hint" class="msg msg--hint" :class="uiText('meta')">{{ hint }}</span>
    <div v-else-if="suggest && !modelValue" class="msg msg--suggest" :class="uiText('meta')">
      <span>{{ suggestLabel ? `${suggestLabel}: ` : 'Vorschlag: ' }}{{ suggest }}</span>
      <button type="button" class="suggest-btn" :class="uiText('meta')" @click="emitValue(suggest, { immediate: true })">Übernehmen</button>
    </div>
  </label>
</template>

<script setup lang="ts">
// UiInput — das Standard-Eingabefeld aller Tools. Diese Datei ist der Verteiler: sie hält die öffentliche Schnittstelle
// (Props, Events, Slots, `el`), wählt den Zweig nach `type` und rendert die Feld-Hülle (.field, Label-Zeile, Meldungen)
// sowie das Standardfeld (Text/Zahl/Passwort/URL/Tel/Suche/E-Mail/Textarea/Select mit Beigaben). Die Teile:
//   InputSettleRow      zugeklappte Ruhezeile (`settle`)          InputCombobox + InputComboChips  type="combobox"
//   InputDropdown       Dropdown (Combobox-Optionen, Vorschläge)  InputColorControl                type="color"
//   InputAffixSelect    Select als Beigabe links/rechts           InputAffixEnd    Beigaben rechts (Suffix, Marke, Status, Aktion)
//   InputMark           ✨/Haken-Marke                            InputFloatingLabel  schwebendes Label
// Logik: useUiInputValue (Wert-Ausgang + Autosave), useUiInputSettle (Zuklappen), useUiInputMarks, useUiInputSuggest,
// useUiInputCombo, useUiInputNoAutofill, useUiInputAffix, useUiInputEmail; Kontext für die Teile: useUiInputCtx. Überblick: docs/hintergrund/eingabefelder.md.
import { computed, inject, onMounted, ref, useId, useSlots } from 'vue'
import { UI_FIELD_ROWS_KEY } from '../../../utils/uiFieldRows'
import { uiInputComboWithout } from '../../../utils/uiInputCombo'
import { uiInputHasValue, uiInputNormalizeUrl } from '../../../utils/uiInputSettle'
import type { UiColorPaletteEntry, UiColorPalettePick } from '../../../utils/uiColor'
import { useUiInputAffix } from '../../../composables/useUiInputAffix'
import { provideUiInputCtx } from '../../../composables/useUiInputCtx'
import { useUiInputEmail } from '../../../composables/useUiInputEmail'
import { useUiInputMarks } from '../../../composables/useUiInputMarks'
import { useUiInputNoAutofill } from '../../../composables/useUiInputNoAutofill'
import { useUiInputSettle } from '../../../composables/useUiInputSettle'
import { useUiInputSuggest } from '../../../composables/useUiInputSuggest'
import { useUiInputValue } from '../../../composables/useUiInputValue'
import ComboSheet from './ComboSheet.vue'
import InputAffixEnd from './InputAffixEnd.vue'
import InputAffixSelect from './InputAffixSelect.vue'
import InputColorControl from './InputColorControl.vue'
import InputComboChips from './InputComboChips.vue'
import InputCombobox from './InputCombobox.vue'
import InputDropdown from './InputDropdown.vue'
import InputFloatingLabel from './InputFloatingLabel.vue'
import InputSettleRow from './InputSettleRow.vue'
import { uiText } from '../../../utils/uiTextRoles'

defineOptions({ inheritAttrs: false })

export interface SelectOption {
  value: string | number
  label: string
  /** Combobox: monospace code prefix shown before the label */
  code?: string
  /** Combobox: thumbnail image rendered before the label in the dropdown */
  image?: string
  /** Combobox: mehrere kleine Logos/Bilder (URLs) vor dem Label, z.B. beide Coins eines Handelspaars (überlappend, 18px) */
  images?: string[]
  /** Combobox: nicht wählbar — gedämpft, Tastatur überspringt sie, Klick tut nichts (Tooltip via `title`/`hint` erklärt warum) */
  disabled?: boolean
  /** Combobox: Tooltip der Zeile (nativ) */
  title?: string
  /** Combobox: Zusatz zum Tooltip (zweite Zeile), z.B. «Nur mit Pro-Konto» */
  hint?: string
  /** Combobox: secondary line shown under the label (duration, dims, status) */
  meta?: string
  /** Combobox: group label — options with the same group share a header */
  group?: string
  /** Combobox + `linkable`: external URL for this option's "open" icon in the
      settled row (e.g. a hosting provider's homepage). Options without one
      simply show no link icon when selected. */
  url?: string
  /** Combobox: vom Elternteil extern nachgeladene Option (z.B. Firmenregister, siehe Event `search`).
      Wird vom internen Suchfilter NICHT nach dem Suchtext ausgefiltert (auch im Bottom-Sheet).
      `group` gruppiert wie gewohnt (Gruppen in Reihenfolge der Optionen). */
  remote?: boolean
}

export interface SuggestOption {
  /** Wert/Schlüssel der Zeile (Elternteil entscheidet, was bei Auswahl passiert) */
  value: string
  label: string
  /** Zweite Zeile unter dem Label (z.B. «8001 Zürich») */
  meta?: string
  /** Icon-Name (UiIcon) vor dem Label */
  icon?: string
}

// kit-standard: kontrolliert — Viele Tools binden `:model-value` ohne Listener (Speichern per change/blur) — Anzeige, Ruhezeile und Prüfung müssen beim Prop-Wert bleiben.
const props = withDefaults(defineProps<{
  modelValue?: string | number | string[] | null
  type?: 'text' | 'email' | 'number' | 'password' | 'url' | 'tel' | 'search' | 'select' | 'textarea' | 'time' | 'date' | 'month' | 'datetime-local' | 'color' | 'combobox' | 'list'
  label?: string
  /** Kurze Erklärung zum Label (Fachbegriff): Info-Icon mit Tooltip hinter dem Label. */
  info?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  error?: string
  hint?: string
  id?: string
  autocomplete?: string
  /** Passwort-Manager-Autofill aus (autocomplete=off + data-lpignore/1p-ignore/bwignore/form-type) — für Felder, die Daten DRITTER
      erfassen. Undefined = injizierter Default (`provideNoAutofill`), sonst false. Passwort-/Login-Felder bleiben immer ausgenommen. */
  noAutofill?: boolean
  /** color only: Alpha-Regler/-Feld, Wert als `#RRGGBBAA` (Default aus: immer `#RRGGBB`) */
  alpha?: boolean
  /** color only: Schnellwahl-Farben im Picker */
  swatches?: string[]
  /** color only: benannte Farbvariablen mit Abstufungen 100/75/50/25 % (Event `pick-palette`) */
  palette?: UiColorPaletteEntry[]
  /** color only: Abschnittstitel der Palette (Default «Marke») */
  paletteLabel?: string
  /** color only: Hintergrund für Stufen < 100 ohne `alpha` (Default `#ffffff`) */
  tintBackdrop?: string
  /** textarea only (type="list" + multiline: Zeilen des offenen Eintrags) */
  rows?: number
  /** type="list": Text des «+ …»-Knopfs (Default «Hinzufügen») */
  addLabel?: string
  /** type="list": lange Sätze — zugeklappt umbrochen, beim Bearbeiten Textarea */
  multiline?: boolean
  /** type="list": Eingabetyp/Validierung der Einträge */
  itemType?: 'text' | 'email' | 'tel' | 'url'
  /* type="list": min/max (Anzahl Einträge) kommen als Attrs durch — nicht als Props, sonst fehlen sie date/number. */
  /** type="list": Enter im letzten Eintrag legt einen neuen an */
  addOnEnter?: boolean
  /** select + combobox */
  options?: SelectOption[]
  /** Freitext-Autocomplete (nur type text/search): Vorschläge unter dem Feld. Das Feld bleibt ein normales
      Textfeld (v-model = getippter Text); der Elternteil lädt die Liste selbst (debounced), UiInput filtert nicht.
      Auswahl → Event `suggest-select`, UiInput setzt dabei KEINEN Wert. */
  suggestions?: SuggestOption[]
  /** Autocomplete: «Suche…»-Zeile mit Spinner im Dropdown */
  suggestLoading?: boolean
  /** combobox: allow selecting multiple values (renders chips) */
  multi?: boolean
  /** combobox: eingetippten Suchtext als Wert übernehmen (Zeile unten im Menü, bleibt beim Scrollen sichtbar; «… übernehmen», Enter) */
  creatable?: boolean
  /** combobox + creatable: Beschriftung der Erstellen-Zeile (Default `„q" übernehmen`) */
  createLabel?: (query: string) => string
  /** combobox + creatable: Erstellen-Zeile/Enter nur, wenn true (z.B. E-Mail-Prüfung). Default: nicht leer */
  createValidate?: (query: string) => boolean
  /** combobox + creatable: Hinweis-Zeile bei leerem Suchtext (Default «Nicht in der Liste? Namen eintippen»; `""` = aus) */
  createHint?: string
  /** combobox + creatable: Hinweis-Zeile wird zur echten Aktion (wählbar per Klick/Pfeiltasten+Enter): schliesst das Menü und emittiert `action` (wie der actionIcon-Knopf). Text weiter aus `createHint`. Default false */
  createHintAction?: boolean
  /** combobox + `suggestions`: auf Touch/schmal (≤720px) als Bottom-Sheet statt angedocktem Dropdown öffnen (Default true; false = immer Dropdown) */
  mobileSheet?: boolean
  /** combobox (single): beim Fokus den aktuellen Wert als Suchtext vorbelegen + markieren (Liste bleibt bis zur ersten Eingabe ungefiltert) */
  editCurrent?: boolean
  /** Text shorthand — left adornment */
  prefix?: string
  /** Text shorthand — right adornment */
  suffix?: string
  /** Left prefix icon (Phosphor name) — plain/borderless, unlike `prefix`'s
      shaded text adornment. Pass `''` to explicitly suppress the `search`
      type's auto-icon. `type="search"` defaults to `icon="search"` when no
      `icon`/`prefix`/`prefixSelectOptions`/`#prefix` slot is given — this is
      the canonical search-field pattern, replacing bespoke wrapper divs. */
  icon?: string
  /** Nur date/month/datetime-local/time: kompakte Inline-Zelle ohne Rahmen/Label (Listen, Tabellen). `#trigger` ersetzt den Auslöser.
      Bei `type="combobox"`: kompaktes Feld (= `size="sm"`, ~28px) für Werkzeugleisten/Pane-Köpfe. */
  compact?: boolean
  /** Feldhöhe: `md` (Default, 34px) · `sm` (~28px, Werkzeugleisten) · `touch` (Tablet/Kasse: ≥60px, Schrift 24px).
      Gilt für Text/Select/Combobox/Date/Textarea-Zeilenfelder (Label, Icons, Aktionen folgen). */
  size?: 'sm' | 'md' | 'touch'
  /** email type: append this domain in prefix mode */
  domainHint?: string | null
  /** email prefix mode placeholder for the local-part */
  prefixPlaceholder?: string
  /** email free mode placeholder */
  freePlaceholder?: string
  /** show spinning loader inside input */
  saving?: boolean
  /** show checkmark inside input (resets externally) */
  saved?: boolean
  /** canonical value to suggest when field is empty */
  suggest?: string
  /** label shown before the suggested value */
  suggestLabel?: string
  /** Left adornment: dropdown options (renders styled select instead of text prefix) */
  prefixSelectOptions?: string[]
  prefixSelectValue?: string
  /** Right adornment: dropdown options (renders styled select instead of text suffix) */
  suffixSelectOptions?: string[]
  suffixSelectValue?: string
  /** Trailing action button — icon name (Phosphor) */
  actionIcon?: string
  /** Trailing action button — label text (icon+text when both set) */
  actionLabel?: string
  /** Disable just the action button */
  actionDisabled?: boolean
  /** Tooltip / aria-title for the action button */
  actionTitle?: string
  /** @deprecated — ohne Wirkung, das Dropdown wird immer an body gehängt (in Dock-Panels an deren Teleport-Ziel).
      Muss nirgends mehr gesetzt werden. */
  dropdownTeleport?: boolean
  /** Autosave: which DB field this value belongs to — passed verbatim to `autosave`.
      One handler can serve many fields this way. No key = autosave never fires,
      even if `autosave` is bound (opt-in per field, not per page). */
  autosaveKey?: string
  /** Autosave: parent-owned persist function, called with (autosaveKey, value).
      UiInput debounces, awaits it, and drives its own saving/saved/error status —
      the parent doesn't hand-wire dirty-tracking or saving/saved props anymore. */
  autosave?: (key: string, value: unknown) => Promise<void>
  /** Autosave debounce in ms. Default: 0 (immediate) for discrete commits
      (select/color/combobox/date — a "change", not a keystroke), 600 for
      free-text typing (text/email/textarea/…). */
  autosaveDelay?: number
  /** Read-first mode for fields set up once and rarely touched again (e.g. a
      client's name/domain): collapses to a compact label+value row with an
      edit pencil once it has a value and loses focus; click the row or the
      pencil to expand the real control back. Works for `date`/`month` too —
      those collapse on the pick instead of on blur (the calendar closes rather
      than blurring). Off by default — zero behavior change for every other
      call site. */
  settle?: boolean
  /** Settled mode only: show a copy-icon next to the pencil in the collapsed
      row (useful for IDs/URLs/keys; skip for prose fields). */
  copyable?: boolean
  /** Settled mode only: stay collapsed even while EMPTY — the row then shows a
      muted „—" instead of an input box. Without it an empty `settle` field
      stays expanded, which is right for a form you are filling in but wrong for
      a detail view, where a never-set optional field (a due date, say) should
      read as a quiet dash rather than an empty bordered box. Opt-in so the
      surfaces that shipped before this keep their behaviour. */
  settleEmpty?: boolean
  /** Settled mode only (needs `settleEmpty`): text the collapsed row shows while
      the field is EMPTY, instead of the muted „—". Rendered as a real statement
      (not dimmed), e.g. „••••••••" for a stored secret the server never sends
      back. The pencil still expands to an empty field; blur while empty
      collapses again. Without it nothing changes. */
  settleEmptyText?: string
  /** Settled mode only: show an "open" icon that opens the value in a new tab.
      For plain text/url fields the value itself is treated as the link target
      (`https://` prepended if no protocol is present). For `combobox`, the
      selected option's own `url` (on `SelectOption`) is used — options with
      no `url` simply don't show the icon. */
  linkable?: boolean
  /** Darstellung: 'stack' (Default, unverändert) oder 'row' = Tabellenzeile
      (Label links in fester Spalte, Wert/Control rechts, Zebra + Hover). Ohne
      Prop erbt das Feld das Layout von einem umgebenden `UiFieldRows`. */
  layout?: 'stack' | 'row'
  /** Vom Tool automatisch vorausgefüllt (Register, Scan, Verzeichnis …): Feld bekommt eine dezente Primär-Tönung + ein
      `sparkles`-Icon, aber NUR solange es einen Wert hat. String = Tooltip-Text (Default «Automatisch ausgefüllt – bitte prüfen»).
      Das Tool übergibt `false`, sobald der Nutzer den Wert ändert. Gilt für alle Varianten inkl. `settle`. */
  autofilled?: boolean | string
  /** Dauerhafter grüner Haken «geprüft» (Adresse aus Verzeichnis, IBAN gültig …), solange ein Wert da ist und kein `error` anliegt.
      String = Tooltip (Default «Geprüft»). Nur der Haken — kein grüner Rand/Hintergrund. */
  valid?: boolean | string
  /** Mensch hat den Autofill geprüft: bei `autofilled` + Wert verschwindet die Tönung, statt ✨ steht ein grüner Haken
      (Tooltip «Automatisch ausgefüllt · geprüft»). Klick auf ✨/Haken emittiert `confirm-autofill`. */
  autofillConfirmed?: boolean
}>(), {
  type: 'text',
  rows: 4,
  multi: false,
  settle: false,
  copyable: false,
  linkable: false,
  settleEmpty: false,
  mobileSheet: true,
  // Vue castet fehlende Booleans sonst zu false → injizierter Default (provideNoAutofill) würde nie greifen.
  noAutofill: undefined,
})

const emit = defineEmits<{
  // Polymorphic value (text string | numeric | combobox single string | combobox multi string[]).
  // Typed loosely so the ~40 call sites' v-model refs + handler annotations stay valid; the
  // `modelValue` prop above is strongly typed for binding clarity.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  'update:modelValue': [value: any]
  'update:prefixSelectValue': [string]
  'update:suffixSelectValue': [string]
  action: []
  /** Klick auf das ✨ (bzw. den Bestätigt-Haken) eines `autofilled`-Felds. Der Aufrufer merkt/toggelt «geprüft». */
  'confirm-autofill': []
  /** color: Palette-Eintrag/Stufe gewählt (zusätzlich zu update:modelValue). Freie Farben senden nichts. */
  'pick-palette': [pick: UiColorPalettePick]
  /** Autocomplete: Vorschlag gewählt (Klick / Enter auf aktiver Zeile). Wert setzt der Elternteil. */
  'suggest-select': [option: SuggestOption]
  /** Combobox: Suchtext im Dropdown/Sheet hat sich geändert (auch '' beim Leeren/Schliessen).
      Der Elternteil kann extern nachladen (selbst debouncen) und `options` mit `remote: true` ergänzen. */
  search: [query: string]
  /** Wert übernommen (Kit-eigenes Event, kein natives): Textfelder beim Verlassen/Enter nach einer Änderung, Select/Combobox/Datum/Farbe/Zeit
      sofort bei der Auswahl. Payload = neuer Wert (bei multi-Combobox das Array). */
  change: [value: unknown]
  blur: [FocusEvent]
  focus: [FocusEvent]
  /** Autosave call threw — parent decides how to surface it (toast, etc).
      UiInput itself only shows a transient alert icon in the status slot. */
  'autosave-error': [key: string, error: unknown]
}>()

const slots = useSlots()
const fieldRowsCtx = inject<{ layout?: 'stack' | 'row' } | null>(UI_FIELD_ROWS_KEY, null)
const isRow = computed(() => (props.layout ?? fieldRowsCtx?.layout) === 'row')
const autoId = useId()
const fieldId = computed(() => props.id || autoId)

// ── Wert-Ausgang, Marken, Ruhezeile ─────────────────────────────────────────
const { emitValue, emitChange, autosaveError, effectiveSaving, effectiveSaved } = useUiInputValue(props, emit)
const hasStdValue = computed(() => uiInputHasValue(props.modelValue))
const marks = useUiInputMarks(props, hasStdValue)
const { autoOn, autoConfirmedOn, validOn, autoTitle, markCheckTitle } = marks

// Natives Control (input/textarea/select der Standard-Modi) — exposed für
// Caret-Zugriff (selectionStart/End, focus) durch Consumer wie Template-Editoren.
const ctrlRef = ref<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null>(null)
const colorPart = ref<InstanceType<typeof InputColorControl> | null>(null)
const comboPart = ref<InstanceType<typeof InputCombobox> | null>(null)
const suggestDropdown = ref<InstanceType<typeof InputDropdown> | null>(null)
const focused = ref(false)
const comboOpen = ref(false)

const settleCtl = useUiInputSettle({
  props,
  hasValue: hasStdValue,
  focused,
  comboOpen,
  saving: effectiveSaving,
  activeEl: () => (props.type === 'combobox' ? comboPart.value?.el : (ctrlRef.value ?? colorPart.value?.el)),
})
const { collapsed } = settleCtl

// ── Beigaben (Präfix/Suffix/Icon/Aktion) und E-Mail-Präfixmodus (`domainHint`) ──
const { hasPrefixSelect, hasSuffixSelect, hasPrefix, hasSuffix, hasAction, hasActionButton, effectiveIcon, hasIconAdornment, labelPinned } = useUiInputAffix(props, slots)
const { effectiveDomain, emailPrefixActive, emailPrefix, onPrefixInput, toggleEmailMode } = useUiInputEmail(props, emitValue)

// ── Autocomplete-Vorschläge (suggestions, type text/search) ─────────────────
const sug = useUiInputSuggest({
  props,
  emailPrefixActive,
  fieldId,
  floatingRef: computed(() => suggestDropdown.value?.el ?? null),
  ctrl: () => ctrlRef.value as HTMLInputElement | null,
  onSelect: (opt) => emit('suggest-select', opt),
})
const {
  anchorRef: suggestAnchorRef, state: suggestState, enabled: suggestEnabled, open: suggestOpen, listId: suggestListId,
  menuStyle: suggestMenuStyle, placement: suggestPlacement, sheetMode: suggestSheetMode, sheetOpen: suggestSheetOpen,
  sheetRows: suggestSheetRows, onClick: onSuggestClick, closeSheet: closeSuggestSheet, sheetPick: suggestSheetPick,
} = sug

function onInput(e: Event) {
  const val = (e.target as HTMLInputElement).value
  if (suggestEnabled.value) sug.act({ type: 'input' })
  emitValue(props.type === 'number' && val !== '' ? Number(val) : val)
}

// ── URL fields accept bare domains ───────────────────────────────────────────
// `type="url"` renders as text + inputmode="url": the native url validation
// would hard-block bare domains ("example.ch") with a browser tooltip. Instead
// the value is normalized to a https:// URL when the user leaves the field or
// submits via Enter (uiInputNormalizeUrl).
function normalizeUrlModel(el: HTMLInputElement) {
  if (props.type !== 'url') return
  const norm = uiInputNormalizeUrl(el.value)
  if (norm !== el.value) {
    el.value = norm
    emitValue(norm)
  }
}

function onStdKeydown(e: KeyboardEvent) {
  // Chrome leert type=search bei Escape nativ → verhindern (Esc darf nie Eingaben löschen; Modal/Suggest schliessen separat).
  if (e.key === 'Escape' && nativeSearchType.value) e.preventDefault()
  if (suggestEnabled.value && sug.act({ type: 'key', key: e.key }).handled) {
    e.preventDefault()
    if (e.key === 'Escape') e.stopPropagation() // schliesst nur das Dropdown, nicht z.B. ein Modal
    return
  }
  if (e.key === 'Enter') normalizeUrlModel(e.target as HTMLInputElement)
}

/** Natives `change` der Eingabe (Blur/Enter nach Änderung) → Kit-Event `change` mit dem übernommenen Wert. */
function onChangeStd(e: Event) {
  const t = e.target as HTMLInputElement | HTMLTextAreaElement | null
  if (props.type === 'url' && t) normalizeUrlModel(t as HTMLInputElement) // «example.ch» → https://… vor dem change (natives change kommt vor blur)
  emitChange(props.type === 'number' && t?.value !== '' && t?.value !== undefined ? Number(t.value) : t?.value)
}

// ── Floating label (standard mode) ──────────────────────────────────────────
// Only when there's room for it: a left adornment/select or a label-suffix
// slot needs the classic label-above row instead (collision otherwise).
function onFocusStd(e: FocusEvent) { focused.value = true; if (suggestEnabled.value && !suggestSheetMode.value) sug.act({ type: 'focus' }); settleCtl.cancel(); emit('focus', e) }
function onBlurStd(e: FocusEvent) {
  focused.value = false
  if (suggestEnabled.value) sug.act({ type: 'blur' })
  if (props.type === 'url' && e.target) normalizeUrlModel(e.target as HTMLInputElement)
  emit('blur', e)
  settleCtl.blurred()
}

// Ein Label wird IMMER als Floating-Label gerendert (nie als zusätzliche Zeile
// über dem Feld — das machte Felder zweizeilig und die Animation uneinheitlich).
// Nur ein eigener `label`/`label-suffix`-Slot (Rich-Content) fällt auf die Label-Zeile zurück.
// Grösse: `size` gewinnt; `compact` an der Combobox = sm.
const sizeClass = computed(() => {
  const sz = props.size ?? (props.compact && props.type === 'combobox' ? 'sm' : 'md')
  return sz === 'md' ? null : `size-${sz}`
})
const isFloating = computed(() =>
  !isRow.value && !!props.label && !slots['label-suffix'] && !slots['label'],
)
// select/color always read as "filled" (no empty native placeholder state to hang the label on)
const floatRaised = computed(() =>
  focused.value || hasStdValue.value || props.type === 'select' || props.type === 'color' || labelPinned.value,
)

// The floating label sits exactly where a native placeholder would (centered,
// muted) while resting — showing both at once doubles up as garbled overlapping
// text. Suppress the native placeholder until the label has actually raised;
// once raised it's out of the way and a real placeholder is safe to show.
function stdPlaceholder(raw: string | undefined) {
  if (!isFloating.value) return raw
  return floatRaised.value ? raw : undefined
}

const { noAutofillData, noAutofillActive, effectiveAutocomplete, nativeSearchType } = useUiInputNoAutofill(props)

const wrapClass = computed(() => ({
  'has-prefix': hasPrefix.value || hasPrefixSelect.value,
  'has-suffix': hasSuffix.value || hasSuffixSelect.value || emailPrefixActive.value,
  'has-action': hasAction.value || !!props.domainHint || hasActionButton.value,
  'is-select': props.type === 'select',
  'is-textarea': props.type === 'textarea',
  'is-autofilled': autoOn.value,
}))

// ── Combobox (Feld: InputCombobox) — Chips entfernen ────────────────────────
function removeChip(v: string) {
  if (!props.multi) return
  emitValue(uiInputComboWithout(props.modelValue, v), { immediate: true })
}

// Der Kalender hat kein Blur — er schliesst nach der Wahl (Zuklappen: useUiInputSettle).
function onDatePicked(value: string | null) {
  emitValue(value, { immediate: true })
  settleCtl.datePicked(value)
}

provideUiInputCtx({
  props,
  emit,
  isFloating,
  isRow,
  hasValue: hasStdValue,
  comboOpen,
  marks,
  status: { saving: effectiveSaving, saved: effectiveSaved, error: autosaveError },
  emitValue,
  settle: { cancel: settleCtl.cancel, blurred: settleCtl.blurred, expand: settleCtl.expand },
})

// SSR-Hydration: Vue 3.5 setzt `:value` beim Hydrieren nur für <input>/<option>, nicht für
// <select>, und SSR rendert kein `selected` → der Select zeigt die ERSTE Option, obwohl das
// Model etwas anderes hält. Nach dem Mount den DOM-Wert einmal ans Model ziehen (ohne SSR
// ist das ein No-op, da der Wert schon stimmt). Präfix-/Suffix-Select: InputAffixSelect.
onMounted(() => {
  const el = props.type === 'select' ? (ctrlRef.value as HTMLSelectElement | null) : null
  if (el && el.value !== String(props.modelValue ?? '')) el.value = String(props.modelValue ?? '')
})

// el = aktives natives Control (combobox: das Such-Input, color: das Hex-Feld, sonst ctrlRef)
defineExpose({
  el: computed(() => ctrlRef.value ?? colorPart.value?.el ?? comboPart.value?.el ?? null),
})
</script>

<style scoped>
/* ── Field wrapper ───────────────────────────────────────────────────── */
.field {
  display: flex;
  flex-direction: column;
  gap: var(--spacing-xs);
  cursor: default;
}
.field.is-disabled { opacity: 0.6; pointer-events: none; }
.combo-field.is-disabled { opacity: 0.65; }

/* ── Label row ───────────────────────────────────────────────────────── */
.label-row {
  font-family: var(--font-label);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xs);
  min-height: 22px;
}

/* ── Feld-Hülle (Wurzeln der Teile InputCombobox/InputSettleRow tragen den Scope dieser Datei mit) ── */
.wrap-shell { position: relative; }
/* Floating-Label selbst: InputFloatingLabel.vue */
/* Platz rechts (Chevron / Clear- + Toggle-Buttons), damit das Ruhe-Label nicht darunterläuft. */
.wrap-shell--select { --_lab-r: 38px; }
.wrap-shell--combo { --_lab-r: 64px; }
/* Opt-in-Grössen (`size`): Höhe --_h; Schrift/Einzug der Eingabe: Feldrahmen, des Labels: InputFloatingLabel. */
.field.size-sm { --_h: var(--ctl-xs); --_h-min: var(--ctl-xs); }
.field.size-touch { --_h: var(--ctl-touch); --_h-min: var(--ctl-touch); }

/* ── Feldrahmen: gleich in Input.vue (Standardfeld) und InputCombobox.vue — nur gemeinsam ändern (Test ui-input-zerlegt-helfer) ── */
.wrap {
  --_b: var(--field-border-color, var(--neu-25));
  display: flex;
  /* nowrap explizit: Tools haben globale Utilities wie `.wrap { flex-wrap: wrap }`,
     die sonst Icon und Eingabe auf zwei Zeilen umbrechen. */
  flex-wrap: nowrap;
  align-items: stretch;
  width: 100%;
  border: 1px solid var(--_b);
  border-radius: var(--c-field-radius, var(--radius-m));
  background: var(--sur);
  overflow: hidden;
  transition: border-color 120ms;
}
.wrap:focus-within { --_b: var(--color-focus, var(--pri)); }
.wrap:has(.ctrl:focus-visible) {
  box-shadow: var(--focus-ring-input, var(--focus-ring));
}
.field.has-error .wrap { --_b: var(--error); }

/* Same control height as UiButton/UiIconButton/UiInputSegmentedPicker —
   textarea is exempt (stays rows-driven), everything else lines up. */
.wrap:not(.is-textarea) { height: var(--_h, var(--c-field-h, var(--ctl-s))); }
/* Opt-in-Grössen (`size`, Höhe --_h an .field): sm = Werkzeugleiste, touch = Tablet/Kasse. */
.field.size-sm .ctrl { font-size: var(--p-s); padding-left: var(--space-s); }
.field.size-touch .ctrl { font-size: var(--font-size-touch) !important; padding-left: var(--spacing-md2); }

/* ── Strip global input/select/textarea styles ───────────────────────── */
.ctrl {
  flex: 1 1 auto;
  min-width: 0;
  width: 100%;
  border: none;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  outline: none;
  padding: var(--space-s) var(--space-m);
  font-family: var(--font-value);
  color: var(--field-value-color, var(--neu));
  resize: vertical;
}
.ctrl::placeholder { color: var(--field-placeholder-color, var(--neu)); font-weight: var(--font-weight-normal); opacity: 1; }
.ctrl:focus {
  border: none;
  box-shadow: none;
}

/* Single-line controls: the wrap is only --ctl-s (34px) high, so the
   12px top/bottom padding of .ctrl pushed the text down (search placeholder
   sat below the icon) or clipped it (<select> value cut off). No vertical
   padding — the browser centres the text in the full height on its own. */
.wrap:not(.is-textarea) .ctrl {
  padding-top: 0;
  padding-bottom: 0;
}
.wrap :deep([data-lastpass-icon-root]) { display: none !important; }
/* Einzeilig, immer: zu lange Werte/Platzhalter werden mit … gekürzt statt umzubrechen. */
input.ctrl, select.ctrl {
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Autofilled (vom Tool vorausgefüllt): Tönung aus --_af-bg/--_af-bd der Hülle (.wrap-shell.is-autofilled) */
.wrap.is-autofilled { background: var(--_af-bg); }
.field:not(.has-error) .wrap.is-autofilled:not(:focus-within) { --_b: var(--_af-bd); }

/* Ruhezeile aufgeklappt: Inhalt bleibt, nur Rahmen/Hintergrund des Felds blenden ein. */
@keyframes settle-frame-in {
  from { border-color: transparent; background-color: transparent; }
}
.settle-opened .wrap { animation: settle-frame-in 120ms ease; }
@media (prefers-reduced-motion: reduce) { .settle-opened .wrap { animation: none; } }

/* font-size ≥16px prevents iOS from auto-zooming on input focus.        */
/* min-height 44px meets Apple/Google tap-target guidelines.             */
@media (max-width: 720px) {
  .ctrl { font-size: var(--p-xl); }
  .wrap:not(.is-textarea) { min-height: var(--_h-min, 44px); }
  .field.size-touch .ctrl { font-size: var(--font-size-touch); }
}
/* ── Ende Feldrahmen ── */

/* textarea taller; select normal */
.wrap.is-textarea { align-items: flex-start; }
/* type="search": WebKit/iOS zeichnet sonst ein natives «searchfield» (eigene Innenabstände,
   ignoriert Höhe/Padding → Platzhalter rutscht unter das Icon, Feld wird zweizeilig).
   Native Optik komplett aus, Text vertikal mittig; Lupe/Clear-Kreuz gibt das Kit selbst. */
input.ctrl[type='search'] {
  -webkit-appearance: none;
  appearance: none;
  height: 100%;
  line-height: normal;
}
input.ctrl[type='search']::-webkit-search-decoration,
input.ctrl[type='search']::-webkit-search-cancel-button,
input.ctrl[type='search']::-webkit-search-results-button,
input.ctrl[type='search']::-webkit-search-results-decoration {
  -webkit-appearance: none;
  appearance: none;
  display: none;
}
.adornment--icon { line-height: 0; }
/* noAutofill: nativ type=search — Optik wie text */
input.ctrl[type="search"] { -webkit-appearance: none; appearance: none; }
input.ctrl[type="search"]::-webkit-search-cancel-button,
input.ctrl[type="search"]::-webkit-search-decoration,
input.ctrl[type="search"]::-webkit-search-results-button,
input.ctrl[type="search"]::-webkit-search-results-decoration { -webkit-appearance: none; appearance: none; display: none; }
/* Textarea + Floating-Label: der angehobene Titel sitzt auf der Rahmenlinie und ragt ~halbe
   Label-Höhe nach innen. Den Abstand trägt der RAHMEN (.wrap padding-top), nicht die Textarea:
   Safari verschiebt Text/Platzhalter über das Textarea-Padding hinaus, die Box beginnt aber
   so erst unterhalb des Labels. Gesamtabstand bis zur ersten Zeile bleibt wie zuvor. */
.wrap-shell.is-floating .wrap.is-textarea {
  --_lab-in: calc(var(--p-xs) * 0.6 + 2px);
  padding-top: var(--_lab-in);
}
.wrap-shell.is-floating .wrap.is-textarea .ctrl {
  padding-top: max(var(--spacing-xs), calc(var(--space-s) + 0.5em - var(--_lab-in)));
}

/* select: own chevron instead of the OS widget (double arrows, theme-blind). */
.wrap.is-select { position: relative; }
.wrap.is-select .ctrl {
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
  padding-right: 34px;
  text-overflow: ellipsis;
}
.wrap.is-select::after {
  content: '';
  position: absolute;
  right: 14px;
  top: 50%;
  width: 6px;
  height: 6px;
  margin-top: -5px;
  border-right: 1.5px solid var(--neu);
  border-bottom: 1.5px solid var(--neu);
  transform: rotate(45deg);
  pointer-events: none;
}

/* color: Wurzel von InputColorControl (Swatch + Hex-Feld) im Standard-Feldrahmen */
.ctrl-color {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: var(--space-xs) var(--space-s);
}

/* ── Adornments links (rechts: InputAffixEnd) ───────────────────────── */
.adornment {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 0 var(--space-s);
  white-space: nowrap;
  user-select: none;
  color: var(--neu);
  background: var(--pri-25);
  border-color: var(--_b);
  transition: border-color 120ms;
}
.adornment--left {
  order: -1;
  border-right: 1px solid var(--_b);
}

/* Icon prefix (e.g. search): plain, no shaded box / divider — the icon reads
   as part of the same field, not a separate segment. */
.adornment--icon {
  background: transparent;
  border-right: none;
  padding-right: var(--space-xxs);
}

/* ── Autofilled (vom Tool vorausgefüllt) ─────────────────────────────── */
.wrap-shell.is-autofilled, .settle-collapsed.is-autofilled {
  --_af-bg: color-mix(in srgb, var(--pri) 25%, var(--sur));
  --_af-bd: color-mix(in srgb, var(--pri) 25%, var(--neu-25));
}

/* ── Settled / read-first mode ───────────────────────────────────────── */
.settle-collapsed {
  flex-direction: row;
  align-items: center;
  gap: var(--spacing-xs);
  min-height: 40px;
  cursor: default;
}
.settle-collapsed.is-disabled { opacity: 0.6; }
/* Aktionen auf Höhe der Wertzeile (nicht des Labels). */
.settle-collapsed.has-label { align-items: flex-end; }
.settle-collapsed.is-multiline { align-items: flex-start; }
.settle-collapsed.fr-row.is-multiline { align-items: start; padding-block: var(--fr-row-pad); }
.settle-collapsed.fr-row.is-multiline :deep(.ui-label) { padding-top: var(--fr-label-top-pad); line-height: var(--fr-label-lh); }

/* ── layout="row" (Tabellenzeile, siehe UiFieldRows) ───────────────────── */
.fr-row {
  --_fr-label-w: var(--field-rows-label-width, var(--field-rows-label-default, min(160px, 40%)));
  display: grid;
  grid-template-columns: var(--_fr-label-w) minmax(0, 1fr);
  column-gap: var(--space-xs);
  align-items: center;
  min-height: 34px;
  padding: 2px var(--fr-inset-x, var(--space-xs));
  gap: 0 var(--space-xs);
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--neu-25);
  transition: background var(--transition);
}
.fr-row[data-fr-odd] { background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
.fr-row[data-fr-last] { box-shadow: none; }
.fr-row:hover { background: color-mix(in srgb, var(--info) 25%, var(--sur)); }
.fr-row.is-disabled:hover { background: inherit; }
.fr-row > .label-row { grid-column: 1; grid-row: 1; min-height: 0; }
.fr-row > .wrap-shell { grid-column: 2; grid-row: 1; padding: 2px 0; }
.fr-row > .msg { grid-column: 2; padding-bottom: var(--space-xxs); }
.fr-row:has(.is-textarea) { align-items: start; }
.fr-row:has(.is-textarea) > .label-row { padding-top: calc(var(--fr-label-top-pad) + 2 * var(--fr-shell-pad)); }
.fr-row :deep(.ui-label) { color: var(--field-label-color, var(--neu)); }
/* Fehler: Zeile leicht rot, Label rot (statt Zebra/Hover) */
.fr-row.has-error,
.fr-row.has-error[data-fr-odd],
.fr-row.has-error:hover,
.fr-row.has-error.is-disabled:hover { background: color-mix(in srgb, var(--error) 25%, var(--sur)); }
.fr-row.has-error :deep(.ui-label) { color: var(--error); }
.fr-row :deep(.ui-label) .req { color: var(--error); }
/* Eingeklappt: Label | Wert | Aktionen auf demselben Raster wie die offene Zeile. */
.settle-collapsed.fr-row { grid-template-columns: var(--_fr-label-w) minmax(0, 1fr) auto; align-items: center; cursor: pointer; }
.settle-collapsed.fr-row.is-disabled { cursor: default; }
/* Zeilenhöhe == offene Zeile: 2px Zeilen-Padding + 2px Shell-Padding + --ctl-s, je oben/unten. */
.settle-collapsed.fr-row { min-height: calc(var(--ctl-s) + 8px); padding-block: 2px; }
.settle-collapsed.fr-row { position: relative; }
@media (max-width: 560px) {
  .fr-row { grid-template-columns: minmax(0, 1fr); padding-block: var(--spacing-xs); }
  .fr-row > .label-row,
  .fr-row > .wrap-shell,
  .fr-row > .msg { grid-column: 1; grid-row: auto; }
  .fr-row:has(.is-textarea) > .label-row { padding-top: 0; }
  .settle-collapsed.fr-row { grid-template-columns: minmax(0, 1fr) auto; min-height: 0; padding-block: var(--spacing-xs); }
}

/* ── Messages ────────────────────────────────────────────────────────── */
.msg--error { color: var(--error); }
.msg--hint  { color: var(--neu); }
.msg--suggest {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  color: var(--neu);
}
.suggest-btn {
  color: var(--pri);
  padding: 0 var(--spacing-xs);
  height: 18px;
  border: 1px solid var(--pri-25);
  border-radius: var(--radius-s);
  background: var(--pri-25);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.suggest-btn:hover {
  background: var(--pri-25);
}

/* ── Adornment select dropdown (linkes InputAffixSelect) ─────────────── */
.adornment--select {
  padding: 0;
}

@media (max-width: 720px) {
  .adornment { font-size: var(--p-m); }
}
</style>
