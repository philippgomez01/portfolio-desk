<!-- @kit gruppe="Inputs / Textfelder" zweck="Tabellenzelle mit Hover-Aktionen: Kopieren und direkt bearbeiten (Text, Zahl, Select, Combobox, Datum, Checkbox)." statt="Normales Formular → UiInput; freistehender Text, der erst per Klick zum Feld wird → UiInlineEdit" beispiel="<UiListEditCell :text='row.name' edit='text' :value='row.name' :save='saveName' />" -->
<template>
  <div ref="root" class="ui-list-edit-cell iec" :data-editable="canEdit && edit !== 'checkbox' && !editing ? '' : undefined" @iec-edit="startEdit" :class="{ 'is-editing': editing, 'is-always': always, 'is-pass': passthrough, 'is-claimed': claimed }">
    <div v-if="editing" class="iec-editor" :class="{ 'is-area': edit === 'textarea' }">
      <UiInput
        v-if="edit === 'select' || edit === 'combobox'" :type="edit" class="iec-input" :model-value="draft" :options="options" :disabled="busy"
        :creatable="edit === 'combobox' && !!create" :edit-current="edit === 'combobox' && !!create" :create-label="createLabel"
        @update:model-value="onPick" @blur="edit === 'select' ? cancel() : undefined"
      />
      <UiInput
        v-else-if="edit === 'multiselect'" type="combobox" multi class="iec-input" :model-value="draft" :options="options" :disabled="busy"
        @update:model-value="(v: any) => (draft = v)" @keydown="onMultiKey"
      />
      <UiInput v-else-if="edit === 'date'" type="date" class="iec-input" :model-value="draft" :disabled="busy" @update:model-value="onPick" />
      <UiInput
        v-else :type="edit === 'number' ? 'number' : edit === 'textarea' ? 'textarea' : 'text'" v-model="draft" class="iec-input" :disabled="busy"
        :rows="edit === 'textarea' ? 3 : undefined" @keydown="onTextKey" @blur="commit()"
      />
    </div>
    <template v-if="!editing || !always">
      <NuxtLink v-if="to && !passthrough" :to="to" class="iec-view iec-link" :class="{ 'is-ghost': editing }" tabindex="-1" draggable="false" @pointerenter="titleIfCut"><slot>{{ text }}</slot></NuxtLink>
      <div v-else class="iec-view" :class="{ 'is-ghost': editing }" @pointerenter="titleIfCut"><slot>{{ text }}</slot></div>
      <span v-if="(showCopy || canEdit) && !editing && !claimed && !isFloat" class="iec-acts">
        <UiIconButton v-if="showCopy" :icon="copied ? 'check' : 'copy'" :title="copied ? L.copied : L.copy" @click.stop.prevent="doCopy" />
        <UiIconButton v-if="canEdit" :icon="edit === 'checkbox' ? (value ? 'check' : 'x') : 'pencil'" :title="L.edit" :disabled="busy" @click.stop.prevent="startEdit" />
      </span>
      <Teleport v-if="floatOpen && isFloat && !editing && !claimed" :to="floatingTarget">
        <span
          class="iec-float" :class="{ 'is-below': floatPos.below }" :style="{ left: floatPos.left + 'px', top: floatPos.top + 'px' }"
          @pointerenter="floatKeep" @pointerleave="floatHide()" @focusin="floatKeep"
        >
          <UiIconButton v-if="showCopy" :icon="copied ? 'check' : 'copy'" :title="copied ? L.copied : L.copy" @click.stop.prevent="doCopy" />
          <UiIconButton v-if="canEdit" :icon="edit === 'checkbox' ? (value ? 'check' : 'x') : 'pencil'" :title="L.edit" :disabled="busy" @click.stop.prevent="startEdit" />
        </span>
      </Teleport>
    </template>
  </div>
</template>

<script setup lang="ts">
// Tabellenzelle mit Hover-Aktionen: Kopieren + (optional) direkt bearbeiten — für die #cell-<key>-Slots von UiListTable
// und (mit `always`) für UiListQuickSheet.
// - #default = Anzeige (sonst `text`); `copy` = Zwischenablage-Text (Default `text`, leer = kein Kopieren-Knopf).
// - edit: 'text' | 'textarea' | 'number' | 'select' | 'combobox' | 'date' (ohne `edit` nur Kopieren). Dropdown-Felder IMMER
//   als select (wenige) bzw. combobox (durchsuchbar) mit `options`. `value` = Rohwert (Enum-Wert, nicht das Label), `save(v)` speichert;
//   wirft es, bleibt der Editor offen + Toast (`e.data.message`). Bearbeiten nur mit `edit` UND `save` (und nicht `disabled`).
//   Text/Zahl: Enter, Blur speichert; Textarea: Cmd/Ctrl+Enter, Blur; Esc bricht ab. Unverändert = kein Request; `required` + leer = kein Speichern.
//   select/combobox/date: Auswahl speichert sofort; Esc / Klick daneben bricht ab.
//   combobox + `create(text)` (+ `createLabel`): getippter Text, der keiner Option entspricht, erscheint als letzte Zeile; Wahl ruft create(text) statt save(). Auch mit
//   `options: []` (reines «umbenennen in …»): der aktuelle Text ist vorbefüllt (UiInput edit-current), Enter mit geändertem Text = create. Fehler/Esc wie bei save.
//   multiselect: `value: string[]`, `options`; Editor = Combobox multi (Chips). Speichert bei Klick daneben bzw. Enter (wenn die Combobox Enter nicht selbst
//   für eine Option braucht), nur wenn sich die Auswahl geändert hat; Esc bricht ab; `required` = mind. ein Wert. `save(string[])`.
//   checkbox: `value: boolean`; Klick auf den Stift schaltet direkt um und speichert `save(boolean)` (kein Editor; Fehler → Toast, Wert bleibt).
// - Zeilen-Link: UiListTable legt `.lt-hit` unter die Zeile, diese Zelle ist positioniert und überdeckt ihn → mit `to` rendert sie
//   die Anzeige selbst als NuxtLink (draggable=false), damit Klick/Tap die Zeile weiter öffnet.
// - Editor (nicht `always`): liegt absolut über der Zelle, die Anzeige bleibt unsichtbar im Flow → Zeilenhöhe unverändert (Textarea öffnet nach unten).
// - Hover-Fläche: UiListTable streckt die Zelle (`.lt-cell > .iec`) über das Zeilen-Padding → Aktionen erscheinen überall in der Zelle.
// - passthrough (intern, von UiListTable für ALLE Zellen genutzt): kein `to`, die Zelle ist für Klicks durchlässig (der `.lt-hit`-Zeilenlink
//   darunter bleibt klickbar; nur Links/Knöpfe/Inputs, Aktionen, Editor und verschachtelte EditCells fangen Klicks). Kopiertext kommt
//   lazy beim ersten Hover/Fokus der Zelle aus `copyFn` bzw. dem Zelltext (innerText); leer oder nur «–»/«—» = kein Kopieren-Knopf; `noCopy` schaltet es ab.
//   Nutzt der Slot-Inhalt selbst eine UiListEditCell, meldet sich diese per provide/inject («claim») → der äussere Wrapper lässt seine Knöpfe weg.
// - Clipping: `.iec-view` schneidet einzeiligen Inhalt an der Zellgrenze mit … ab (auch beliebige span/div aus dem Slot; nicht bei `always`).
// - actions: 'inline' | 'float'. 'float' = Kopieren/Stift erscheinen bei Hover/Fokus der Zelle NICHT über dem Wert, sondern als kleine Pille
//   AUSSERHALB der Zelle (Teleport nach body, position: fixed, über der rechten oberen Zellkante, unterhalb wenn oben kein Platz; Ausblend-Verzögerung
//   180 ms als Hover-Brücke; verschwindet beim Scrollen/Verlassen). Einblenden erst nach ~150 ms Verweilen (Fokus sofort), höchstens EINE Pille in der ganzen
//   Seite (`uiListCellFloat` in utils/uiListColMenu.ts): die neue ersetzt die alte ohne Lücke, Hover auf eine Pille verwirft wartende Einblendungen.
//   Klicks auf die Pille gehen nie an die Zeile (Teleport + stop/prevent). Ohne Prop erbt die Zelle den Wert von UiListTable (`cellActions`, Default 'float'),
//   ausserhalb einer Tabelle 'inline'. Nur Maus (hover: hover); `always` (Touch-Sheet) bleibt immer inline.
// - Klick-Semantik in UiListTable: Klick in die Zelle öffnet die Zeile (rowTo/row-click); nur in Zeilen ohne Ziel startet ein Klick den Editor
//   (Event `iec-edit` an `.iec[data-editable]`). Der Stift startet ihn immer.
// - always: Aktionen immer sichtbar neben dem Wert (36px, Touch-Sheet). Texte über `labels` (copy, copied, edit) überschreibbar.
import { computed, inject, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import type { Ref } from 'vue'
import UiIconButton from '../IconButton.vue'
import UiInput from '../input/Input.vue'
import { comboIsCreated } from '../../../utils/uiComboCreate'
import { uiListCellFloat } from '../../../utils/uiListColMenu'
import type { UiListFloatOwner } from '../../../utils/uiListColMenu'
import { UI_LIST_LABELS, uiListIsBlankText, uiListSameSelection } from '../../../utils/uiListTypes'
import type { UiListEditKind, UiListEditValue, UiListLabels } from '../../../utils/uiListTypes'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
const floatingTarget = useFloatingTarget()

const props = defineProps<{
  text: string
  copy?: string
  edit?: UiListEditKind
  value?: UiListEditValue
  options?: { value: string; label: string; disabled?: boolean }[]
  save?: (v: any) => Promise<void>
  to?: string
  always?: boolean
  disabled?: boolean
  /** Leerer Text wird nicht gespeichert. */
  required?: boolean
  /** combobox: getippter Text wird als Option angeboten; Wahl → create(text) statt save(). */
  create?: (text: string) => Promise<void>
  createLabel?: (text: string) => string
  labels?: Partial<UiListLabels>
  passthrough?: boolean
  copyFn?: () => string | undefined | null
  noCopy?: boolean
  /** 'float' = Aktionen als Popover ausserhalb der Zelle (Default: von UiListTable geerbt, sonst 'inline'). */
  actions?: 'inline' | 'float'
}>()

const ACTIONS_KEY = 'ui-list-cell-actions'
const injectedActions = inject<Ref<'inline' | 'float'> | null>(ACTIONS_KEY, null)
const isFloat = computed(() => !props.always && (props.actions ?? injectedActions?.value ?? 'inline') === 'float')
const floatOpen = ref(false)
const floatPos = ref({ left: 0, top: 0, below: false })
let floatTimer: ReturnType<typeof setTimeout> | null = null
const floatCell = () => (props.passthrough ? root.value?.parentElement : root.value) ?? root.value
const floatOwner: UiListFloatOwner = {
  show() {
    const cell = floatCell()
    if (!cell || !isFloat.value || editing.value || claimed.value || !(showCopy.value || canEdit.value)) return
    const r = cell.getBoundingClientRect()
    if (!r.width) return
    const below = r.top < 40
    floatPos.value = { left: Math.max(48, r.right), top: below ? r.bottom + 4 : r.top - 4, below }
    floatOpen.value = true
  },
  hide() { if (floatTimer) { clearTimeout(floatTimer); floatTimer = null } floatOpen.value = false },
}
function floatShow(now = false) {
  if (!isFloat.value || editing.value || claimed.value) return
  if (typeof matchMedia !== 'undefined' && !matchMedia('(hover: hover)').matches) return
  if (floatTimer) { clearTimeout(floatTimer); floatTimer = null }
  if (!(showCopy.value || canEdit.value)) return
  if (floatOpen.value) return floatOwner.show()
  uiListCellFloat.request(floatOwner, now)
}
function floatHide(now = false) {
  uiListCellFloat.cancel(floatOwner)
  if (floatTimer) clearTimeout(floatTimer)
  if (now || !floatOpen.value) { floatTimer = null; floatOpen.value = false; uiListCellFloat.released(floatOwner); return }
  floatTimer = setTimeout(() => { floatOpen.value = false; floatTimer = null; uiListCellFloat.released(floatOwner) }, 180)
}
function floatKeep() { uiListCellFloat.cancel(); if (floatTimer) { clearTimeout(floatTimer); floatTimer = null } }

const CLAIM_KEY = 'ui-list-iec-claim'
const claims = ref(0)
if (props.passthrough) provide(CLAIM_KEY, claims)
const parentClaim = props.passthrough ? null : inject<Ref<number> | null>(CLAIM_KEY, null)
if (parentClaim) { parentClaim.value++; onBeforeUnmount(() => { parentClaim.value-- }) }
const claimed = computed(() => claims.value > 0)

const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const toast = useUiToast()

const editing = ref(false)
const draft = ref<any>('')
const busy = ref(false)
const copied = ref(false)
const root = ref<HTMLElement | null>(null)

const isBlank = uiListIsBlankText
const copyOk = ref(false)
const copyValue = computed(() => (props.copy ?? props.text ?? '').trim())
const showCopy = computed(() => props.passthrough ? copyOk.value && !props.noCopy : !!copyValue.value)
/** Aktueller Kopiertext (zum Klick-/Hoverzeitpunkt). */
function readCopy(): string {
  if (!props.passthrough) return copyValue.value
  if (props.copyFn) return (props.copyFn() ?? '').toString().trim()
  const v = root.value?.querySelector<HTMLElement>(':scope > .iec-view')
  return (v?.innerText ?? v?.textContent ?? '').trim()
}
function refreshCopy() { copyOk.value = !props.noCopy && !isBlank(readCopy()) }
const canEdit = computed(() => !!props.edit && !!props.save && !props.disabled)
const isPick = computed(() => props.edit === 'select' || props.edit === 'combobox' || props.edit === 'date' || props.edit === 'multiselect')

async function doCopy() {
  try {
    const t = readCopy()
    if (isBlank(t)) return
    await navigator.clipboard.writeText(t)
    copied.value = true
    setTimeout(() => (copied.value = false), 1200)
  } catch { toast.push('Kopieren nicht möglich', 'error') }
}

/** Abgeschnittener Text → Volltext als Tooltip (in Tabellen setzt UiListTable ihn an der Zelle bzw. am Zeilen-Link). */
function titleIfCut(e: Event) {
  const el = e.currentTarget as HTMLElement
  if (el.scrollWidth > el.clientWidth + 1) { if (!el.title) el.title = (el.innerText ?? '').replace(/\s+/g, ' ').trim() }
  else if (el.title) el.removeAttribute('title')
}

async function toggleBool() {
  if (busy.value) return
  busy.value = true
  try { await props.save!(!props.value) }
  catch (e: any) { toast.push(e?.data?.message || e?.message || 'Speichern fehlgeschlagen', 'error') }
  finally { busy.value = false }
}
async function startEdit() {
  if (props.edit === 'checkbox') return toggleBool()
  draft.value = props.edit === 'multiselect' ? (Array.isArray(props.value) ? [...props.value] : []) : (props.value ?? '')
  editing.value = true
  await nextTick()
  const el = root.value?.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, textarea, select')
  el?.focus()
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) { try { el.select() } catch { /* date/number */ } }
}
function cancel() { if (!busy.value) editing.value = false }
async function commit(raw: any = draft.value) {
  if (!editing.value || busy.value) return
  let next: string | number | string[] | null
  if (props.edit === 'multiselect') {
    next = Array.isArray(raw) ? [...raw] : []
    if ((props.required && !next.length) || uiListSameSelection(next, Array.isArray(props.value) ? props.value : [])) { editing.value = false; return }
    busy.value = true
    try { await props.save!(next); editing.value = false }
    catch (e: any) { toast.push(e?.data?.message || e?.message || 'Speichern fehlgeschlagen', 'error') }
    finally { busy.value = false }
    return
  }
  if (props.edit === 'number') {
    const s = String(raw ?? '').trim().replace(',', '.')
    next = s === '' ? null : Number(s)
    if (typeof next === 'number' && Number.isNaN(next)) { editing.value = false; return }
  } else if (props.edit === 'text' || props.edit === 'textarea') {
    next = String(raw ?? '').trim()
    if (props.required && !next) { editing.value = false; return }
  } else {
    next = raw == null ? '' : raw
  }
  if (props.edit === 'combobox' && props.create && comboIsCreated(next, props.options)) {
    const text = String(next).trim()
    if (text === String(props.value ?? '').trim()) { editing.value = false; return }
    busy.value = true
    try { await props.create(text); editing.value = false }
    catch (e: any) { toast.push(e?.data?.message || e?.message || 'Speichern fehlgeschlagen', 'error') }
    finally { busy.value = false }
    return
  }
  const prev = (props.value as string | number | null | undefined) ?? (typeof next === 'number' || next === null ? null : '')
  if (next === prev || (next === null && prev === '') || String(next ?? '') === String(props.value ?? '')) { editing.value = false; return }
  busy.value = true
  try {
    await props.save!(next)
    editing.value = false
  } catch (e: any) {
    toast.push(e?.data?.message || e?.message || 'Speichern fehlgeschlagen', 'error')
  } finally { busy.value = false }
}
function onPick(v: any) { draft.value = v; commit(v) }
function onMultiKey(e: KeyboardEvent) {
  // Enter, das die Combobox nicht selbst verbraucht hat (Option wählen), schliesst + speichert.
  if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); commit() }
}
function onTextKey(e: KeyboardEvent) {
  if (e.key !== 'Enter') return
  if (props.edit === 'textarea' && !(e.metaKey || e.ctrlKey)) return
  e.preventDefault(); commit()
}

// Esc + Klick daneben (für Dropdown/Datum, deren Popover teleportiert sind).
function onDocKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !editing.value) return
  e.preventDefault(); e.stopPropagation(); cancel()
}
function onDocDown(e: PointerEvent) {
  if (!editing.value || !isPick.value || props.edit === 'select') return
  const t = e.target as HTMLElement
  if (root.value?.contains(t) || t.closest?.('.combo-dropdown, [role="dialog"], [role="listbox"]')) return
  if (props.edit === 'multiselect') commit(); else cancel()
}
if (import.meta.client) {
  // Dokument-Listener nur während des Bearbeitens (Tabellen haben hunderte Zellen).
  watch(editing, (on) => {
    document.removeEventListener('keydown', onDocKey, true)
    document.removeEventListener('pointerdown', onDocDown, true)
    if (on) floatHide(true)
    if (!on) return
    document.addEventListener('keydown', onDocKey, true)
    document.addEventListener('pointerdown', onDocDown, true)
  })
  let host: HTMLElement | null = null
  const onFloatLeave = () => floatHide()
  const onFloatFocusOut = (e: FocusEvent) => { if (!host?.contains(e.relatedTarget as Node | null)) floatHide(true) }
  const onScrollAway = () => { if (floatOpen.value) floatHide(true) }
  const onEnter = (e: Event) => { if (props.passthrough) refreshCopy(); floatShow(e.type === 'focusin') }
  onMounted(() => {
    host = (props.passthrough ? root.value?.parentElement : root.value) ?? null
    host?.addEventListener('pointerenter', onEnter)
    host?.addEventListener('focusin', onEnter)
    host?.addEventListener('pointerleave', onFloatLeave)
    host?.addEventListener('focusout', onFloatFocusOut)
    window.addEventListener('scroll', onScrollAway, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('keydown', onDocKey, true)
    document.removeEventListener('pointerdown', onDocDown, true)
    host?.removeEventListener('pointerenter', onEnter)
    host?.removeEventListener('focusin', onEnter)
    host?.removeEventListener('pointerleave', onFloatLeave)
    host?.removeEventListener('focusout', onFloatFocusOut)
    window.removeEventListener('scroll', onScrollAway, true)
    if (floatTimer) clearTimeout(floatTimer)
    uiListCellFloat.released(floatOwner)
  })
}
</script>

<style scoped>
.iec { position: relative; min-width: 0; }
.iec.is-editing { z-index: 2; }
.iec-view { display: block; min-width: 0; }
/* Nie über die Zellgrenze: einzeiliger Anzeige-Inhalt (auch fremdes span/div aus dem Slot) wird mit … abgeschnitten, Volltext als title (Hover).
   Bewusst NICHT bei `is-always` (Touch-Sheet, dort umbrechen die Werte) — Editor/Aktionen liegen ausserhalb von .iec-view und bleiben unberührt. */
.iec:not(.is-always) .iec-view { overflow: hidden; text-overflow: ellipsis; }
.iec:not(.is-always) .iec-view > :is(div, p, strong, em) { min-width: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.iec-link { color: inherit; text-decoration: none; -webkit-user-drag: none; }
.iec-input { width: 100%; }
/* Durchlässig: Klicks auf Text erreichen den Zeilenlink (.lt-hit); interaktive Teile fangen sie weiter. */
.iec.is-pass { pointer-events: none; }
.iec.is-pass .iec-editor { pointer-events: auto; }
/* Knopfleiste ist breiter als die Knöpfe (Padding/Lücke): nur die Knöpfe fangen Klicks, der Rest geht an .lt-hit. */
.iec.is-pass .iec-acts { pointer-events: none; }
.iec.is-pass :deep(:is(a, button, input, select, textarea, summary, label, .iec)) { pointer-events: auto; }
/* Inline-Editor in Tabellen: kein Platz im Flow — die (unsichtbare) Anzeige behält die Zeilenhöhe, der Editor überlagert sie. */
.iec-view.is-ghost { visibility: hidden; }
/* Der Rahmen liegt im Zell-/Zeilen-Padding (negativer Rand = --_iec-pad), der Innenabstand der Eingabe gibt ihn zurück (Rahmen 1px) → Text steht
   exakt auf der x-Position des Anzeigetexts. Schrift wie die Zelle (erbt), kleiner Radius, kein Fokus-Halo, kein Label-Platz, Höhe < Zeilenhöhe. */
.iec:not(.is-always) .iec-editor { --_iec-pad: var(--space-xs); --_iec-h: calc(var(--ctl-s) - 6px);
  position: absolute; left: calc(-1 * var(--_iec-pad)); right: calc(-1 * var(--_iec-pad)); top: 50%; transform: translateY(-50%); z-index: 3;
  font-size: inherit; font-weight: inherit; line-height: inherit; }
.iec:not(.is-always) .iec-editor :deep(.field) { gap: 0; margin: 0; min-height: 0; }
.iec:not(.is-always) .iec-editor :deep(.wrap-shell) { padding: 0; margin: 0; }
.iec:not(.is-always) .iec-editor :deep(.floating-label) { display: none; }
.iec:not(.is-always) .iec-editor :deep(.field .wrap) { border-radius: var(--radius-s); box-shadow: var(--shadow-s, none); }
.iec:not(.is-always) .iec-editor :deep(.field .wrap:focus-within),
.iec:not(.is-always) .iec-editor :deep(.field .wrap:has(.ctrl:focus-visible)) { box-shadow: var(--shadow-s, none); border-color: var(--color-focus, var(--pri)); }
.iec:not(.is-always) .iec-editor :deep(.field .wrap:not(.is-textarea)) { height: var(--_iec-h); min-height: 0; }
.iec:not(.is-always) .iec-editor :deep(.field .wrap .ctrl) { font-size: inherit; font-weight: inherit; line-height: normal; padding-left: calc(var(--_iec-pad) - 1px); }
.iec:not(.is-always) .iec-editor :deep(.field .wrap.is-textarea .ctrl) { padding-top: 5px; padding-bottom: 5px; }
.iec:not(.is-always) .iec-editor :deep(.field .wrap.is-select::after) { right: 10px; }
.iec:not(.is-always) .iec-editor :deep(.combo-affs) { right: 2px; }
.iec:not(.is-always) .iec-editor :deep(.combo-affs .aff-btn) { width: 22px; height: 22px; }
/* multiselect: Chips überlagern als Leiste unter dem Feld, damit die Zeilenhöhe gleich bleibt. */
.iec:not(.is-always) .iec-editor :deep(.combo-chips) { position: absolute; top: 100%; left: 0; right: 0; z-index: 1; margin-top: 2px; padding: var(--space-xxs);
  background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-s); box-shadow: var(--shadow-s, none); }
.iec:not(.is-always) .iec-editor.is-area { top: 0; transform: none; }
.iec-acts {
  /* Hintergrund = Zeilen-Hover-Ton von UiListTable (sichtbar nur, solange die Zeile gehovert ist). */
  --iec-bg: color-mix(in srgb, var(--info) 25%, var(--sur));
  position: absolute; top: 50%; right: 0; z-index: 2; transform: translateY(-50%);
  display: none; gap: 2px; padding-left: var(--space-m);
  background: linear-gradient(to right, transparent, var(--iec-bg, transparent) var(--space-m));
}
/* float: Popover ausserhalb der Zelle (body), rechtsbündig am Zellrand, oberhalb (bzw. unterhalb bei is-below). */
.iec-float { position: fixed; z-index: 8000; display: inline-flex; gap: 2px; padding: 2px; transform: translate(-100%, -100%);
  background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-s); box-shadow: var(--shadow-m, var(--shadow-s, none)); }
.iec-float.is-below { transform: translateX(-100%); }
.iec-float :deep(.icon-btn) { width: 26px; height: 26px; }
.iec-acts :deep(.icon-btn) { width: 26px; height: 26px; }
.is-always:not(.is-editing) { display: flex; align-items: center; gap: var(--space-xs); }
.is-always .iec-view { flex: 1; overflow-wrap: anywhere; }
.is-always .iec-acts { position: static; transform: none; display: inline-flex; padding: 0; background: none; flex-shrink: 0; }
.is-always .iec-acts :deep(.icon-btn) { width: 44px; height: 44px; }
@media (hover: hover) {
  .iec:hover .iec-acts, .iec:focus-within .iec-acts { display: inline-flex; }
  /* In Tabellen gilt die ganze Zelle als Hover-Fläche (auch bei durchlässigem Wrapper / verschachtelter EditCell). */
  :global(.lt-cell:hover .iec .iec-acts) { display: inline-flex; }
}
</style>
