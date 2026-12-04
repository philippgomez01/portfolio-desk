<!-- @kit gruppe="intern" zweck="Teil von UiInput: Feld der Combobox (Suche, Knöpfe, Dropdown bzw. Bottom-Sheet, Floating-Label)." -->
<template>
  <div class="ui-input__combobox wrap-shell wrap-shell--combo" :class="{ 'is-floating': ctx.isFloating.value, 'is-autofilled': marks.autoOn.value }">
    <!-- .combo is position:relative so dropdown + affs anchor to it.
         .wrap is the visible border box (same system as the standard input). -->
    <div ref="comboRef" class="combo" :class="{ 'is-open': ctx.comboOpen.value, 'is-disabled': p.disabled }">
      <div class="wrap" :class="{ 'is-error': !!p.error, 'is-autofilled': marks.autoOn.value, 'has-mark': marks.markOn.value }">
        <input
          ref="inputRef"
          type="text"
          class="ctrl"
          :class="[uiText('value'), { 'has-clear': c.showClear.value, 'has-status': status.saving.value || status.saved.value || status.error.value, 'has-action': hasActionButton }]"
          :value="c.displayValue.value"
          :placeholder="c.comboEffectivePlaceholder.value"
          :disabled="p.disabled"
          :readonly="c.sheetMode.value || undefined"
          :inputmode="c.sheetMode.value ? 'none' : undefined"
          :aria-haspopup="c.sheetMode.value ? 'dialog' : undefined"
          :aria-invalid="!!p.error || undefined"
          autocomplete="off"
          v-bind="noAutofillData"
          @focus="(e: FocusEvent) => { c.onFocus(); ctx.emit('focus', e) }"
          @click="c.onClick"
          @input="c.onInput"
          @keydown.down.prevent="c.sheetMode.value ? c.openSheet() : c.moveActive(1)"
          @keydown.up.prevent="c.sheetMode.value ? c.openSheet() : c.moveActive(-1)"
          @keydown.enter.prevent="c.sheetMode.value ? c.openSheet() : c.commitActive()"
          @keydown.esc="c.onEscape"
          @blur="(e: FocusEvent) => { c.onBlur(); ctx.emit('blur', e) }"
        />
      </div>

      <!-- affs are siblings of .wrap, positioned absolute relative to .combo -->
      <div class="combo-affs">
        <InputMark :state="marks.markState.value" :auto-title="marks.autoTitle.value" :check-title="marks.markCheckTitle.value" @confirm="ctx.emit('confirm-autofill')" />
        <Transition name="status">
          <div v-if="status.saving.value || status.saved.value || status.error.value" class="aff-status" :class="{ 'is-saved': status.saved.value && !status.saving.value, 'is-error': status.error.value }">
            <UiSpinner v-if="status.saving.value" class="spin" size="sm" tone="inherit" aria-hidden="true" />
            <svg v-else-if="status.error.value" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a1 1 0 0 0 .86 1.5h18.64a1 1 0 0 0 .86-1.5L13.71 3.86a1 1 0 0 0-1.72 0Z" />
            </svg>
            <svg v-else width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </Transition>
        <button
          v-if="c.showClear.value"
          type="button"
          class="aff-btn"
          tabindex="-1"
          v-tooltip="'Auswahl entfernen'"
          aria-label="Auswahl entfernen"
          @mousedown.prevent
          @click="c.clearSingle"
        >
          <UiIcon name="x" :size="13" />
        </button>
        <button
          v-if="hasActionButton"
          type="button"
          class="aff-btn"
          tabindex="-1"
          :disabled="p.disabled || p.actionDisabled"
          v-tooltip="p.actionTitle || p.actionLabel || undefined"
          :aria-label="p.actionTitle || p.actionLabel || undefined"
          @mousedown.prevent
          @click="ctx.emit('action')"
        >
          <UiIcon v-if="p.actionIcon" :name="p.actionIcon" :size="13" />
          <span v-if="p.actionLabel">{{ p.actionLabel }}</span>
        </button>
        <button
          type="button"
          class="aff-btn aff-toggle"
          :disabled="p.disabled"
          tabindex="-1"
          v-tooltip="ctx.comboOpen.value ? 'Schließen' : 'Öffnen'"
          :aria-label="ctx.comboOpen.value ? 'Schließen' : 'Öffnen'"
          @mousedown.prevent
          @click="c.toggle"
        >
          <UiIcon :name="ctx.comboOpen.value ? 'chevron-up' : 'chevron-down'" :size="13" />
        </button>
      </div>

      <InputDropdown
        ref="dropdownRef"
        kind="combo"
        :open="ctx.comboOpen.value && !c.sheetMode.value"
        :menu-style="c.menuStyle.value"
        :up="c.placement.value === 'top'"
        :active="c.activeIdx.value"
        :rows="c.filtered.value"
        :selected="c.isSelected"
        :has-create="!!c.createCandidate.value"
        :create-text="c.createLabelText.value"
        :hint-text="c.createHintText.value"
        :hint-action="!!p.createHintAction"
        @pick="c.selectValue"
        @hover="(i: number) => (c.activeIdx.value = i)"
        @create="c.selectValue(c.createCandidate.value!)"
        @hint="p.createHintAction ? c.runHintAction() : c.focusForCreate()"
      >
        <template v-if="$slots.option" #option="o"><slot name="option" v-bind="o" /></template>
      </InputDropdown>

      <!-- Touch/schmal: Bottom-Sheet statt angedocktem Dropdown (ComboSheet.vue) -->
      <ComboSheet
        v-if="c.sheetMode.value"
        :open="ctx.comboOpen.value"
        :title="p.label || p.placeholder"
        :rows="c.sheetRows.value"
        :selected="c.sheetSelected.value"
        :multi="p.multi"
        :query="c.query.value"
        :search-placeholder="p.placeholder || 'Suchen…'"
        :autofocus-search="c.sheetAutofocus.value"
        :create-text="c.createCandidate.value != null ? c.createLabelText.value : ''"
        :hint-text="c.createHintText.value"
        :hint-action="c.hintActionRow.value"
        @update:query="c.onSheetQuery"
        @pick="c.sheetPick"
        @create="c.createCandidate.value != null && c.selectValue(c.createCandidate.value)"
        @hint="c.runHintAction"
        @close="c.close()"
      >
        <template v-if="$slots.option" #option="o"><slot name="option" v-bind="o" /></template>
      </ComboSheet>
    </div>

    <InputFloatingLabel v-if="ctx.isFloating.value" :label="p.label" :required="p.required" :info="p.info" :raised="c.comboRaised.value" />
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput (type="combobox"): alles innerhalb der Feld-Hülle — Such-Input im Rahmen, Knöpfe rechts (Marke, Status,
// Leeren, Aktion, Auf/Zu), das angedockte Dropdown (InputDropdown) bzw. auf Touch/schmal das Bottom-Sheet (ComboSheet)
// und das Floating-Label. Logik: useUiInputCombo; Props/Zustand/Ausgänge aus dem UiInput-Kontext. Die Hülle (.field,
// Label-Zeile, Chips, Meldungen) rendert Input.vue.
import { computed, ref } from 'vue'
import ComboSheet from './ComboSheet.vue'
import InputDropdown from './InputDropdown.vue'
import InputFloatingLabel from './InputFloatingLabel.vue'
import InputMark from './InputMark.vue'
import { useUiInputCombo } from '../../../composables/useUiInputCombo'
import { useUiInputCtx } from '../../../composables/useUiInputCtx'
import { useUiInputNoAutofill } from '../../../composables/useUiInputNoAutofill'
import type { SelectOption } from './Input.vue'
import { uiText } from '../../../utils/uiTextRoles'

defineSlots<{
  option?: (p: { option: SelectOption; active: boolean; selected: boolean }) => unknown
}>()

const ctx = useUiInputCtx()
const p = ctx.props
const { marks, status } = ctx
const { noAutofillData } = useUiInputNoAutofill(p)

const dropdownRef = ref<InstanceType<typeof InputDropdown> | null>(null)
const c = useUiInputCombo({
  props: p,
  open: ctx.comboOpen,
  isFloating: ctx.isFloating,
  floatingRef: computed(() => dropdownRef.value?.el ?? null),
  emitValue: ctx.emitValue,
  onSearch: (q) => ctx.emit('search', q),
  onAction: () => ctx.emit('action'),
  settleCancel: ctx.settle.cancel,
  settleBlurred: ctx.settle.blurred,
})
const { inputRef, comboRef } = c

const hasActionButton = computed(() => !!p.actionIcon || !!p.actionLabel)

defineExpose({ el: inputRef, focus: c.focusInput })
</script>

<style scoped>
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

.combo-field .wrap.is-autofilled .ctrl, .combo-field .wrap.has-mark .ctrl { margin-right: 22px; }
.spin { display: block; }

.status-enter-active,
.status-leave-active { transition: opacity 180ms, transform 180ms; }
.status-enter-from   { opacity: 0; transform: scale(0.6); }
.status-leave-to     { opacity: 0; transform: scale(0.6); }

/* ── Combobox: container + affs ──────────────────────────────────────── */
.combo { position: relative; }
.combo.is-disabled { pointer-events: none; }

.combo-field .wrap:focus-within {
  box-shadow: var(--focus-ring-input, var(--focus-ring));
}
.combo-field .wrap.is-error { --_b: var(--error); }

/* room for aff buttons */
.combo-field .ctrl { padding-right: 40px; }
.combo-field .ctrl.has-clear  { padding-right: 68px; }
.combo-field .ctrl.has-status { padding-right: 62px; }
.combo-field .ctrl.has-clear.has-status { padding-right: 90px; }
.combo-field .ctrl.has-action { padding-right: 68px; }
.combo-field .ctrl.has-action.has-clear { padding-right: var(--space-xxxxl); }
.combo-field .ctrl.has-action.has-status { padding-right: 90px; }
.combo-field .ctrl.has-action.has-clear.has-status { padding-right: 118px; }

.combo-affs {
  position: absolute;
  right: 6px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 0;
  z-index: 1;
}
.aff-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: none;
  background: transparent;
  border-radius: 6px;
  color: var(--neu);
  cursor: pointer;
  padding: 0;
  transition: background 120ms, color 120ms;
}
.aff-btn:hover:not(:disabled) {
  background: var(--fill-hover);
  color: var(--neu);
}
.aff-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.aff-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: var(--neu);
  transition: color 200ms;
}
.aff-status.is-saved { color: var(--success); }
.aff-status.is-error { color: var(--error); }
</style>
