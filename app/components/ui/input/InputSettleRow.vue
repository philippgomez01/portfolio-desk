<!-- @kit gruppe="intern" zweck="Teil von UiInput: zugeklappte Ruhezeile (settle) mit Label, lesbarem Wert und Aktionen." -->
<template>
  <div class="ui-input__settle-row field settle-collapsed" :class="{ 'is-disabled': p.disabled, 'has-label': !!p.label, 'fr-row': ctx.isRow.value, 'is-autofilled': marks.autoOn.value, 'has-error': !!p.error, 'is-multiline': p.type === 'textarea' }">
    <button type="button" class="settle-row" :disabled="p.disabled" @click="ctx.settle.expand">
      <span class="settle-text">
        <!-- Ohne Label kein Label-Slot: sonst rendert ein `required`-Feld in
             der Ruhezeile nur ein einsames rotes Sternchen über dem Wert. -->
        <UiInputLabel v-if="p.label" :label="p.label" :required="p.required" :info="p.info" />
        <span class="settle-value" :class="[{ 'is-empty': displayValue === '—' }, ctx.isRow.value ? uiText('large') : ((displayValue === '—') ? uiText('large') : uiText('value'))]">{{ displayValue }}</span>
      </span>
    </button>
    <div class="settle-actions">
      <InputMark :state="marks.markState.value" :auto-title="marks.autoTitle.value" :check-title="marks.markCheckTitle.value" @confirm="ctx.emit('confirm-autofill')" />
      <Transition name="status">
        <div v-if="showStatus" class="settle-status" :class="{ 'is-saved': status.saved.value && !status.saving.value, 'is-error': status.error.value }">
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
      <span v-if="$slots['settle-actions']" class="settle-extra"><slot name="settle-actions" /></span>
      <UiIconButton v-if="linkHref" icon="external-link" size="sm" title="Öffnen (neuer Tab)" @click.stop="openLink" />
      <UiIconButton v-if="p.copyable" icon="copy" size="sm" title="Kopieren" @click.stop="copyValue" />
      <UiIconButton v-if="!p.disabled" icon="pencil" size="sm" title="Bearbeiten" @click.stop="ctx.settle.expand" />
    </div>
    <!-- Unsichtbarer Klick-Füller: Restbreite der Zeile klappt ebenfalls auf. -->
    <button v-if="!p.disabled" type="button" class="settle-fill" tabindex="-1" aria-hidden="true" @click="ctx.settle.expand" />
  </div>
</template>

<script setup lang="ts">
// Teil von UiInput (`settle`): die zugeklappte Ruhezeile «Label + lesbarer Wert» mit Marke, Speicher-Status, eigenen
// Knöpfen (#settle-actions), Öffnen/Kopieren und Stift. Klick auf Zeile, Füller oder Stift klappt auf (ctx.settle.expand).
// Wann zugeklappt wird, entscheidet useUiInputSettle in Input.vue; die Anzeige-Regeln stehen in utils/uiInputSettle.ts.
// Die Wurzel trägt `field settle-collapsed` (+ `fr-row`) — deren Regeln stehen bei den übrigen Feld-Wurzeln in Input.vue.
import { computed } from 'vue'
import InputMark from './InputMark.vue'
import { copyText } from '../../../utils/uiClipboard'
import { uiInputSettleCopyText, uiInputSettleCore, uiInputSettleDisplay, uiInputSettleLink } from '../../../utils/uiInputSettle'
import { useUiInputCtx } from '../../../composables/useUiInputCtx'
import { uiText } from '../../../utils/uiTextRoles'

defineSlots<{
  'settle-actions'?: () => unknown
}>()

const ctx = useUiInputCtx()
const p = ctx.props
const { marks, status } = ctx

const showStatus = computed(() => status.saving.value || status.saved.value || status.error.value)
const core = computed(() => uiInputSettleCore(p))
const displayValue = computed(() => uiInputSettleDisplay(core.value, p))
const linkHref = computed(() => uiInputSettleLink(p))

async function copyValue() {
  if (!ctx.hasValue.value) return
  await copyText(uiInputSettleCopyText(core.value, p))
}

function openLink() {
  const href = linkHref.value
  if (href) window.open(href, '_blank', 'noopener,noreferrer')
}
</script>

<style scoped>
/* ── Teile der Ruhezeile (Wurzel-Regeln .settle-collapsed/.fr-row: Input.vue) ── */
.settle-actions .aff-auto, .settle-actions .aff-valid { align-self: center; }
.settle-collapsed.is-autofilled .settle-value { color: var(--field-value-color, var(--neu)); }
.spin { display: block; }

.status-enter-active,
.status-leave-active { transition: opacity 180ms, transform 180ms; }
.status-enter-from   { opacity: 0; transform: scale(0.6); }
.status-leave-to     { opacity: 0; transform: scale(0.6); }

.settle-fill {
  flex: 1 1 0;
  align-self: stretch;
  min-width: 0;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
}
.settle-row {
  display: block;
  min-width: 0;
  flex: 0 1 auto;
  text-align: left;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  font: inherit;
  color: inherit;
}
.settle-row:disabled { cursor: default; }
.settle-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.settle-value {
  color: var(--field-value-color, var(--neu));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.settle-collapsed.is-multiline .settle-value { white-space: pre-wrap; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
.settle-collapsed.is-multiline .settle-actions { align-self: flex-start; }
.settle-collapsed.fr-row.is-multiline .settle-value { padding-block: var(--fr-multiline-pad); line-height: var(--fr-value-lh); }
.settle-collapsed.fr-row.is-multiline .settle-actions { grid-column: 3; align-self: start; }
.settle-collapsed.fr-row.is-multiline .settle-text { align-items: start; }
.settle-value.is-empty { color: var(--field-placeholder-color, var(--neu)); }
.settle-actions {
  display: flex;
  align-items: center;
  gap: var(--spacing-xs);
  flex-shrink: 0;
}
/* Slot #settle-actions: eigene Knöpfe vor Öffnen/Kopieren/Stift; ändert die Zeilenhöhe nie (Text wird gekürzt statt Umbruch). */
.settle-extra { display: inline-flex; align-items: center; gap: var(--spacing-xs); min-width: 0; max-height: var(--ctl-s); overflow: hidden; white-space: nowrap; }
.settle-extra > * { min-width: 0; max-width: 100%; }
.settle-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: var(--neu);
  transition: color 200ms;
}
.settle-status.is-saved { color: var(--success); }
.settle-status.is-error { color: var(--error); }

/* layout="row": Label | Wert | Aktionen auf demselben Raster wie die offene Zeile. */
.settle-collapsed.fr-row .settle-row,
.settle-collapsed.fr-row .settle-text {
  grid-column: 1 / 3;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  min-width: 0;
}
.settle-collapsed.fr-row .settle-text { grid-column: 1 / -1; row-gap: 0; }
/* Spaltenabstand Label | Wert immer mindestens --space-xs (Subgrid erbt, explizit abgesichert). */
.settle-collapsed.fr-row .settle-row,
.settle-collapsed.fr-row .settle-text { column-gap: var(--space-xs); }
/* Lange Labels umbrechen statt an den Wert zu stossen. */
.settle-collapsed.fr-row .settle-text :deep(.ui-label),
.settle-collapsed.fr-row .settle-text > :first-child:not(.settle-value) { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
/* Wert exakt dort, wo im offenen Feld der Text steht: .ctrl-Einzug + 1px Rahmen; gleiche Schrift. */
.settle-collapsed.fr-row .settle-value {
  line-height: normal;
  padding-left: calc(var(--space-m) + 1px);
}
.settle-collapsed.fr-row .settle-actions { grid-column: 3; margin-right: -10px; } /* Glyphe (14px im 34px-Knopf) endet an der Zeilen-Inset-Kante = Radio/Haken der UiTile */
.settle-collapsed.fr-row .settle-fill { position: absolute; inset: 0; z-index: 0; }
.settle-collapsed.fr-row .settle-row,
.settle-collapsed.fr-row .settle-actions { position: relative; z-index: 1; }
.settle-collapsed.fr-row .settle-row { background: none; }
@media (max-width: 560px) {
  /* offen: Label-Zeile + (Shell 2px + Feld) → Wert so hoch wie Shell + Feld */
  .settle-collapsed.fr-row .settle-value { min-height: calc(var(--ctl-s) + 4px); display: flex; align-items: center; padding-left: calc(var(--space-m) + 1px); }
  .settle-collapsed.fr-row .settle-row { grid-column: 1; grid-template-columns: minmax(0, 1fr); }
  .settle-collapsed.fr-row .settle-text { grid-column: 1; grid-template-columns: minmax(0, 1fr); }
  .settle-collapsed.fr-row .settle-actions { grid-column: 2; }
}
</style>
