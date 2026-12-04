<!-- @kit gruppe="intern" zweck="Teil von UiInput: Beigaben rechts im Standardfeld (Suffix/Domain, Marke, Speicher-Status, Aktion)." -->
<template>
  <!-- suffix: select dropdown OR email domain OR custom -->
  <InputAffixSelect
    v-if="hasSuffixSelect"
    side="right"
    :options="p.suffixSelectOptions"
    :value="p.suffixSelectValue"
    @pick="(v: string) => ctx.emit('update:suffixSelectValue', v)"
  />
  <div v-else-if="hasSuffix || emailPrefix" class="adornment adornment--right" :class="uiText('large')">
    <slot name="suffix">
      <template v-if="emailPrefix">@{{ domain }}</template>
      <template v-else>{{ p.suffix }}</template>
    </slot>
  </div>

  <div v-if="marks.markOn.value" class="adornment adornment--auto" :class="uiText('large')">
    <InputMark :state="marks.markState.value" :auto-title="marks.autoTitle.value" :check-title="marks.markCheckTitle.value" @confirm="ctx.emit('confirm-autofill')" />
  </div>

  <!-- save status: spinner while saving, checkmark after saved, alert on autosave error -->
  <Transition name="status">
    <div v-if="status.saving.value || status.saved.value || status.error.value" class="adornment adornment--status" :class="[uiText('large'), { 'is-saved': status.saved.value && !status.saving.value, 'is-error': status.error.value }]">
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

  <!-- action: email toggle OR custom slot OR prop-driven button -->
  <div v-if="hasAction || p.domainHint" class="adornment adornment--action" :class="uiText('large')">
    <slot name="action">
      <button
        v-if="p.domainHint"
        type="button"
        class="toggle-btn"
        :disabled="p.disabled"
        v-tooltip="emailPrefix ? 'Andere Domain verwenden' : 'Mit Domain-Suffix'"
        :aria-label="emailPrefix ? 'Andere Domain verwenden' : 'Mit Domain-Suffix'"
        @click="emit('toggle-email')"
      >
        <UiIcon :name="emailPrefix ? 'pencil' : 'link'" :size="12" />
      </button>
    </slot>
  </div>
  <div v-else-if="hasActionButton" class="adornment adornment--action" :class="uiText('large')">
    <button
      type="button"
      class="action-btn"
      :class="{ 'action-btn--labelled': !!p.actionLabel }"
      :disabled="p.disabled || p.actionDisabled"
      v-tooltip="!p.actionLabel ? (p.actionTitle || undefined) : undefined"
      :aria-label="p.actionTitle || p.actionLabel || undefined"
      @click="ctx.emit('action')"
    >
      <UiIcon v-if="p.actionIcon" :name="p.actionIcon" :size="14" />
      <span :class="uiText('large')" v-if="p.actionLabel">{{ p.actionLabel }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput (Standardfeld): alles rechts von der Eingabe im Rahmen — Suffix-Select, Suffix-Text bzw. «@domain»
// im E-Mail-Präfixmodus (#suffix), Autofill-/Geprüft-Marke, Speicher-Status (Spinner/Haken/Warnung) und die Aktion
// (#action, E-Mail-Umschalter oder actionIcon/actionLabel-Knopf). Mehrere Wurzeln (Geschwister von .ctrl in .wrap).
import InputAffixSelect from './InputAffixSelect.vue'
import InputMark from './InputMark.vue'
import { useUiInputCtx } from '../../../composables/useUiInputCtx'
import { uiText } from '../../../utils/uiTextRoles'

defineProps<{
  hasSuffixSelect?: boolean
  /** Suffix-Text oder #suffix-Slot vorhanden. */
  hasSuffix?: boolean
  /** E-Mail-Präfixmodus: Suffix zeigt «@domain», Umschalter auf «andere Domain». */
  emailPrefix?: boolean
  /** Domain des Präfixmodus. */
  domain?: string
  /** #action-Slot vorhanden. */
  hasAction?: boolean
  /** actionIcon/actionLabel gesetzt. */
  hasActionButton?: boolean
}>()

const emit = defineEmits<{
  /** E-Mail: zwischen Präfixmodus und freier Adresse wechseln. */
  'toggle-email': []
}>()

defineSlots<{
  suffix?: () => unknown
  action?: () => unknown
}>()

const ctx = useUiInputCtx()
const p = ctx.props
const { marks, status } = ctx
</script>

<style scoped>
/* ── Beigaben rechts (Grundform wie die linke Beigabe in Input.vue) ── */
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
.adornment--right {
  border-left: 1px solid var(--_b);
}
.adornment--action {
  background: transparent;
  padding: 0;
  border-left: 1px solid var(--_b);
}

/* ── Email toggle button ─────────────────────────────────────────────── */
.toggle-btn {
  height: 100%;
  padding: 0 10px;
  color: var(--neu);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: color 120ms, background 120ms;
}
.toggle-btn:hover { color: var(--neu); background: var(--fill-hover); }
.toggle-btn:disabled { pointer-events: none; opacity: 0.5; }

/* ── Trailing action button (icon-only or icon+text) ─────────────────── */
.action-btn {
  height: 100%;
  padding: 0 var(--space-s);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--spacing-xs);
  font-family: inherit;
  color: var(--neu);
  background: var(--pri-25);
  transition: color 120ms, background 120ms;
  white-space: nowrap;
}
.action-btn--labelled { padding: 0 14px; }
.action-btn:hover { color: var(--neu); background: var(--fill-hover); }
.action-btn:disabled { pointer-events: none; opacity: 0.5; }

.adornment--auto { display: flex; align-items: center; padding: 0 var(--spacing-xs) 0 0; }
.wrap.is-select .adornment--auto { margin-right: 28px; }
.wrap.is-textarea .adornment--auto { align-items: flex-start; padding-top: var(--spacing-xs); }

/* ── Save status ─────────────────────────────────────────────────────── */
.adornment--status {
  background: transparent;
  padding: 0 10px;
  border-left: 1px solid var(--_b);
  color: var(--neu);
  transition: color 200ms;
}
.adornment--status.is-saved { color: var(--success); }
.adornment--status.is-error { color: var(--error); }
.spin { display: block; }

.status-enter-active,
.status-leave-active { transition: opacity 180ms, transform 180ms; }
.status-enter-from   { opacity: 0; transform: scale(0.6); }
.status-leave-to     { opacity: 0; transform: scale(0.6); }

/* Suffix-Select (InputAffixSelect): Fläche ohne Innenabstand */
.adornment--select {
  padding: 0;
}

@media (max-width: 720px) {
  .adornment { font-size: var(--p-m); }
}
</style>
