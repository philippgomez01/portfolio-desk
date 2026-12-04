<script setup lang="ts">
// Native select, styled with the component library's tokens (see Field.vue).
const model = defineModel<string>({ required: true })
defineProps<{ label: string; options: { value: string; label: string }[] }>()
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id"><UiInputLabel :label="label" /></label>
    <select :id="id" v-model="model">
      <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
    </select>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-xxs);
}

select {
  height: var(--ctl-m);
  padding: 0 var(--space-s);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  background: var(--sur);
  color: var(--neu);
  font: inherit;
}

select:focus-visible {
  outline: none;
  border-color: var(--pri);
}
</style>
