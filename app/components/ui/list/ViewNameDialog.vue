<!-- @kit gruppe="intern" zweck="Namens-Dialog für Listen-Ansichten (von UiListViewsMenu und UiListViewChanges genutzt)." -->
<template>
  <LayoutModal v-model:open="open" :title="title" width="sm">
    <div class="vnd-form" @keydown.enter.prevent="submit">
      <UiInput v-model="draft" :label="L.viewName" autofocus />
      <UiInputCheckbox v-if="withShared" v-model="shared">{{ L.viewShared }}</UiInputCheckbox>
    </div>
    <template #footer>
      <UiButton variant="ghost" @click="open = false">{{ L.viewCancel }}</UiButton>
      <UiButton :disabled="!draft.trim()" @click="submit">{{ L.viewSave }}</UiButton>
    </template>
  </LayoutModal>
</template>

<script setup lang="ts">
// Namens-Dialog der Listen-Ansichten (von ViewsMenu/ViewChanges genutzt): «Als neue Ansicht…» (Name + Checkbox «Für das ganze Team sichtbar»,
// Default AUS = privat) bzw. Umbenennen (`withShared=false`). Kein Einleitungstext. Emit `submit({ name, shared })`.
import { computed, ref, watch } from 'vue'
import type { UiListLabels } from '../../../utils/uiListTypes'
import { UI_LIST_LABELS } from '../../../utils/uiListTypes'
import LayoutModal from '../../layout/Modal.vue'
import UiButton from '../Button.vue'
import UiInput from '../input/Input.vue'
import UiInputCheckbox from '../input/Checkbox.vue'

const props = withDefaults(defineProps<{ title: string; name?: string; withShared?: boolean; labels?: Partial<UiListLabels> }>(), { name: '', withShared: true, labels: undefined })
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ submit: [payload: { name: string; shared: boolean }] }>()
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))
const draft = ref('')
const shared = ref(false)
watch(open, (o) => { if (o) { draft.value = props.name; shared.value = false } })
function submit() {
  const name = draft.value.trim()
  if (!name) return
  open.value = false
  emit('submit', { name, shared: shared.value })
}
</script>

<style scoped>
.vnd-form { display: flex; flex-direction: column; gap: var(--space-m); padding-top: 10px; } /* 10px: Floating-Label nicht abschneiden */
</style>
