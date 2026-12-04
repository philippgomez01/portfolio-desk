<!-- @kit gruppe="Inputs / Textfelder" zweck="Liste von Texten (Telefon, Mails) im Feldraster mit Hinzufügen/Entfernen; Einsatz über UiInput type list." statt="Eine Zeile pro Eintrag in EINEM Textarea → UiStringListEditor; Schlüssel/Wert-Paare → UiKeyValueEditor" beispiel="<UiInputListField v-model='phones' label='Telefon' item-type='tel' add-label='Nummer hinzufügen' />" -->
<template>
  <!-- `<UiInput type="list">`: Liste von Texten (v-model string[]). Im UiFieldRows-Kontext EINE `.fr-row` auf dem Raster der
       `.settle-collapsed.fr-row`-Zeile (Label | Wert | Aktionen); jeder Eintrag ist eine Unterzeile gleicher Höhe. -->
  <div class="ui-lf" :class="{ 'is-row': isRow, 'fr-row': isRow, 'is-disabled': disabled, 'has-error': !!error, 'is-multiline': multiline }">
    <div v-if="!isRow && label" class="lf-head"><UiInputLabel :label="label" :required="required" :info="info" /></div>
    <div v-for="(item, i) in rows" :key="keys[i] ?? i" class="lf-entry">
      <div v-if="isRow" class="lf-cell lf-label" :class="[uiText('small'), { 'is-empty': i > 0 }]"><UiInputLabel v-if="i === 0 && label" :label="label" :required="required" :info="info" /></div>
      <div class="lf-cell lf-value" :class="{ 'is-open': isOpen(i), 'is-invalid': invalid(i) }" @focusout="onFocusOut($event, i)" @keydown.esc.stop="cancel(i)" @keydown.enter="onEnter($event, i)">
        <UiInput
          v-if="isOpen(i)"
          :type="multiline ? 'textarea' : itemType" :rows="multiline ? rows_ : undefined" :placeholder="placeholder ?? undefined" :disabled="disabled"
          :model-value="item" :error="invalid(i) ? invalidText : undefined" layout="stack" no-autofill
          @update:model-value="(v: any) => setAt(i, String(v ?? ''))"
        />
        <!-- ui-kit: ok — Wert-Zeile im Settle-Look (wie .settle-row in ui/input/Input.vue) -->
        <button v-else type="button" class="lf-text" :class="uiText('large')" :disabled="disabled" @click="open(i)"><span class="lf-text-in" :class="uiText('large')">{{ item }}</span></button>
        <span v-if="!isOpen(i) && !item" class="lf-text is-empty" :class="uiText('large')">—</span>
      </div>
      <div class="lf-cell lf-actions">
        <template v-if="!virtual">
          <UiIconButton v-if="linkable && linkHref(item)" icon="external-link" size="sm" title="Öffnen (neuer Tab)" @click.stop="openLink(item)" />
          <UiIconButton v-if="copyable && item" icon="copy" size="sm" title="Kopieren" @click.stop="copy(item)" />
          <UiIconButton v-if="settle && !disabled && !isOpen(i)" icon="pencil" size="sm" title="Bearbeiten" @click.stop="open(i)" />
          <UiIconButton v-if="!disabled && canRemove" icon="x" tone="error" size="sm" :title="removeLabel" @click.stop="removeAt(i)" />
        </template>
      </div>
    </div>
    <div v-if="!disabled && canAdd && !virtual" class="lf-entry lf-add-entry">
      <div v-if="isRow" class="lf-cell lf-label is-empty" :class="uiText('small')" />
      <div class="lf-cell lf-value lf-add-cell">
        <!-- ui-kit: ok — Text-Knopf bündig mit dem Werttext -->
        <button type="button" class="lf-add" @click="add"><UiIcon name="plus" :size="14" /><span :class="uiText('small')">{{ addLabel }}</span></button>
      </div>
      <div class="lf-cell lf-actions" />
    </div>
    <div v-if="error || hint" class="lf-entry lf-msg-entry">
      <div v-if="isRow" class="lf-cell lf-label is-empty" :class="uiText('small')" />
      <span class="lf-msg" :class="[uiText('meta'), error ? 'is-error' : 'is-hint']">{{ error || hint }}</span>
      <span />
    </div>
  </div>
</template>

<script setup lang="ts">
// `<UiInput type="list" v-model="phones" label="Telefon" settle copyable add-label="Nummer hinzufügen" item-type="tel" />`
// Liste von Texten. Gefüllte Einträge zeigen (mit `settle`) nur Text + Aktionen (Link, Kopieren, Stift, ×); Klick/Stift klappt NUR
// diesen Eintrag auf (Blur/Enter schliesst, Esc verwirft). Neuer Eintrag = offen + fokussiert. Leere Einträge verschwinden beim Zuklappen.
// Leere Liste: ein offenes Feld (Eingabe legt den ersten Eintrag an). Ohne `settle` sind alle Einträge dauerhaft offene Felder.
import { computed, getCurrentInstance, inject, nextTick, ref } from 'vue'
import { UI_FIELD_ROWS_KEY } from '../../../utils/uiFieldRows'
import { isEmail, isPhone, isUrlOrDomain } from '../../../utils/uiValidate'
import { copyText } from '../../../utils/uiClipboard'
import { useUiRepeatRows } from '../../../composables/useUiRepeatRows'
import { uiText } from '../../../utils/uiTextRoles'

const props = withDefaults(defineProps<{
  label?: string
  info?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  settle?: boolean
  copyable?: boolean
  linkable?: boolean
  /** Text des «+ …»-Knopfs. */
  addLabel?: string
  /** Lange Sätze: zugeklappt umbrochen, beim Bearbeiten Textarea. */
  multiline?: boolean
  rows?: number
  itemType?: 'text' | 'email' | 'tel' | 'url'
  min?: number
  max?: number
  /** Enter im letzten Eintrag legt einen neuen an. */
  addOnEnter?: boolean
  removeLabel?: string
  error?: string
  hint?: string
  /** `row` = Tabellenzeile (Default: aus dem UiFieldRows-Kontext). */
  layout?: 'stack' | 'row'
}>(), { addLabel: 'Hinzufügen', removeLabel: 'Entfernen', itemType: 'text', min: 0, rows: 3 })

const emit = defineEmits<{ add: [item: string, index: number]; remove: [item: string, index: number] }>()
const model = defineModel<string[]>({ default: () => [] })

const ctx = inject<{ layout?: 'stack' | 'row' } | null>(UI_FIELD_ROWS_KEY, null)
const isRow = computed(() => (props.layout ?? ctx?.layout) === 'row')
const rows_ = computed(() => props.rows)

const items = computed(() => model.value ?? [])
const virtual = computed(() => items.value.length === 0 && !props.disabled)
const rows = computed(() => (items.value.length ? items.value : ['']))
// Grenzen + stabile Schlüssel je Zeile (inkl. Platzhalter-Zeile): composables/useUiRepeatRows.ts
const { canAdd, canRemove, keys, addKey, removeKey } = useUiRepeatRows({
  items: () => items.value, rowCount: () => rows.value.length, min: () => props.min, max: () => props.max,
})

const editIdx = ref<number | null>(null)
let orig: string | null = null // Wert beim Öffnen (null = neuer Eintrag)
const isOpen = (i: number) => !props.disabled && (!props.settle || virtual.value || editIdx.value === i)

const el = ref<HTMLElement | null>(null)
const inst = getCurrentInstance()
function cellEl(i: number): HTMLElement | null {
  const root = inst?.proxy?.$el as HTMLElement | undefined
  return (root?.querySelectorAll<HTMLElement>('.lf-value:not(.lf-add-cell)')?.[i]) ?? null
}
function focusCell(i: number) {
  nextTick(() => nextTick(() => {
    const f = cellEl(i)?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')
    if (!f) return
    f.focus()
    try { const n = f.value.length; f.setSelectionRange(n, n) } catch { /* Typ ohne Selection (email/number) */ }
  }))
}

function setAt(i: number, v: string) {
  const next = [...items.value]
  next[i] = v
  model.value = next
}
function open(i: number) {
  if (props.disabled || editIdx.value === i) return
  orig = items.value[i] ?? ''
  editIdx.value = i
  focusCell(i)
}
function add() {
  if (!canAdd.value) return
  const next = [...items.value, '']
  addKey()
  model.value = next
  orig = null
  editIdx.value = next.length - 1
  emit('add', '', next.length - 1)
  focusCell(next.length - 1)
}
function removeAt(i: number) {
  const item = items.value[i] ?? ''
  removeKey(i)
  model.value = items.value.filter((_, j) => j !== i)
  if (editIdx.value === i) editIdx.value = null
  else if (editIdx.value != null && editIdx.value > i) editIdx.value--
  emit('remove', item, i)
}
function finish(i: number) {
  if (editIdx.value !== i && !(virtual.value)) return
  editIdx.value = null
  const v = items.value[i]
  if (v === undefined) return
  const t = v.trim()
  if (!t) { removeAt(i); return }
  if (t !== v) setAt(i, t)
}
function cancel(i: number) {
  if (editIdx.value !== i) return
  if (orig == null) removeAt(i)
  else setAt(i, orig)
  editIdx.value = null
}
function onFocusOut(e: FocusEvent, i: number) {
  if (!props.settle) return
  const cell = e.currentTarget as HTMLElement
  setTimeout(() => {
    if (editIdx.value !== i || cell.contains(document.activeElement)) return
    finish(i)
  }, 0)
}
function onEnter(e: KeyboardEvent, i: number) {
  if (e.isComposing || e.shiftKey || !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) return
  e.preventDefault()
  const last = i === items.value.length - 1
  if (props.settle) finish(i)
  if (props.addOnEnter && last && items.value[i]?.trim() && canAdd.value) nextTick(add)
}

const VALIDATORS = { email: isEmail, tel: isPhone, url: isUrlOrDomain } as const
const invalidText = computed(() => ({ email: 'Ungültige E-Mail', tel: 'Ungültige Nummer', url: 'Ungültige Adresse', text: '' })[props.itemType])
function invalid(i: number) {
  const v = items.value[i]
  if (!v || props.itemType === 'text') return false
  return !VALIDATORS[props.itemType](v)
}

function linkHref(v: string) {
  const t = v.trim()
  if (!t) return null
  if (props.itemType === 'email') return `mailto:${t}`
  if (props.itemType === 'tel') return `tel:${t.replace(/\s+/g, '')}`
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`
}
function openLink(v: string) {
  const h = linkHref(v)
  if (!h) return
  if (h.startsWith('http')) window.open(h, '_blank', 'noopener,noreferrer')
  else window.location.href = h
}
async function copy(v: string) { await copyText(v) }

defineExpose({ add, focus: () => focusCell(0) })
</script>

<style scoped>
/* Raster = .settle-collapsed.fr-row (ui/input/Input.vue): Label | Wert | Aktionen; Tokens aus theme/base.css. */
.ui-lf {
  --_fr-label-w: var(--field-rows-label-width, var(--field-rows-label-default, min(160px, 40%)));
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: var(--space-xs);
  align-items: start;
}
/* Die Wurzel trägt auch die Scope-ID von Input.vue (type="list" rendert ListField als Wurzel) → `.fr-row[data-v-Input]`
   (0,2,0: align-items:center, min-height:34px, padding) trifft sie. Je nach CSS-Reihenfolge (Prod: Input nach ListField)
   gewinnt es gegen `.ui-lf`. Darum hier mit 0,3,0 selbst setzen, nie von der Reihenfolge abhängig. */
.ui-lf.is-row {
  align-items: start;
  min-height: 0;
  grid-template-columns: var(--_fr-label-w) minmax(0, 1fr) auto;
  padding: var(--fr-row-pad) var(--fr-inset-x, var(--space-xs));
  background: transparent;
  box-shadow: inset 0 -1px 0 var(--neu-25);
  transition: background var(--transition);
}
.ui-lf.is-row[data-fr-odd] { background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
.ui-lf.is-row[data-fr-last] { box-shadow: none; }
.ui-lf.is-row:hover { background: color-mix(in srgb, var(--info) 25%, var(--sur)); }
.ui-lf.is-row.has-error,
.ui-lf.is-row.has-error[data-fr-odd],
.ui-lf.is-row.has-error:hover { background: color-mix(in srgb, var(--error) 25%, var(--sur)); }
.lf-head { grid-column: 1 / -1; padding-bottom: var(--space-xxxs); }
.lf-entry { display: contents; }
.lf-cell { min-width: 0; min-height: var(--fr-unit-h); box-sizing: border-box; padding-block: var(--fr-shell-pad); display: flex; align-items: center; }
.lf-label :deep(.ui-label) { line-height: inherit; color: var(--field-label-color, var(--neu)); overflow-wrap: anywhere; }
.has-error .lf-label :deep(.ui-label) { color: var(--error); }
.lf-value > :deep(.field), .lf-value > :deep(.ui-input) { flex: 1 1 auto; min-width: 0; }
.lf-text {
  display: flex; align-items: center; width: 100%; min-height: calc(var(--fr-unit-h) - 2 * var(--fr-shell-pad));
  text-align: left; background: none; border: none; cursor: pointer; font-family: inherit;
  padding: 0 0 0 var(--fr-text-indent); line-height: normal;
  color: var(--field-value-color, var(--neu));
}
.lf-text:disabled { cursor: default; }
.lf-text-in { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.is-multiline .lf-text-in { white-space: pre-wrap; overflow: visible; overflow-wrap: anywhere; line-height: inherit; }
.is-multiline .lf-cell { align-items: flex-start; }
/* Label auf der Textlinie der ersten Wertzeile, mit Abstand zur Zeilenoberkante (Tokens: theme/base.css) */
.is-multiline .lf-label { padding-block: var(--fr-label-top-pad) 0; line-height: var(--fr-label-lh); }
/* Ruhezustand: Eintrag = Texthöhe + gleicher Abstand oben/unten (kein min-height / `rows`); `rows` gilt nur im offenen Textfeld. */
.is-multiline .lf-value:not(.is-open),
.is-multiline .lf-add-cell { min-height: 0; padding-block: 0; }
.is-multiline .lf-value:not(.is-open) .lf-text { min-height: 0; align-items: flex-start; padding-block: var(--fr-multiline-pad); line-height: var(--lh-snug); }
.is-multiline .lf-add { padding-block: var(--fr-multiline-pad); }
.lf-text.is-empty { color: var(--field-placeholder-color, var(--neu)); }
.lf-value.is-invalid:not(.is-open) .lf-text-in { color: var(--error); }
.lf-actions { align-self: start; justify-self: end; justify-content: flex-end; gap: var(--spacing-xs); }
.is-multiline .lf-actions { align-items: flex-start; min-height: 0; height: 0; padding-block: 0; margin-top: var(--fr-shell-pad); overflow: visible; }
.lf-add-cell { min-height: var(--fr-unit-h); }
.lf-add {
  display: inline-flex; align-items: center; gap: var(--spacing-xs);
  background: none; border: none; cursor: pointer; font-family: inherit;
  padding: 0 0 0 var(--fr-text-indent); color: var(--pri);
}
.lf-add:hover { text-decoration: underline; }
.lf-msg { grid-column: 2; padding: 0 0 var(--space-xxxs) var(--fr-text-indent); }
.lf-msg.is-error { color: var(--error); }
.lf-msg.is-hint { color: var(--neu); }
.ui-lf:not(.is-row) .lf-msg { grid-column: 1; }
.ui-lf.is-disabled { opacity: 0.6; }
@media (max-width: 560px) {
  .ui-lf.is-row { grid-template-columns: minmax(0, 1fr) auto; padding-block: var(--spacing-xs); }
  .lf-label,
  .is-multiline .lf-label { grid-column: 1 / -1; min-height: 0; padding-block: 0; line-height: normal; }
  .lf-label.is-empty { display: none; }
  .lf-msg { grid-column: 1; }
}
</style>
