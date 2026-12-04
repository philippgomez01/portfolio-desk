<script setup lang="ts">
// Plain text field. The component library's own input is not vendored here
// (see app/components/ui/README.md), so this stays a small local component
// styled with the library's tokens.
const model = defineModel<string>({ required: true })
withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'email' | 'password'
    autocomplete?: string
    placeholder?: string
    maxlength?: number
    required?: boolean
    hideLabel?: boolean
  }>(),
  { type: 'text', required: false, hideLabel: false },
)
const id = useId()
</script>

<template>
  <div class="field">
    <label :for="id" :class="{ 'sr-only': hideLabel }"><UiInputLabel :label="label" :required="required" /></label>
    <input
      :id="id"
      v-model="model"
      :type="type"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :required="required"
    />
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-xxs);
  flex: 1;
  min-width: 0;
}

input {
  width: 100%;
  height: var(--ctl-m);
  padding: 0 var(--space-s);
  border: 1px solid var(--neu-25);
  border-radius: var(--radius-s);
  background: var(--sur);
  color: var(--neu);
  font: inherit;
  transition: border-color var(--transition);
}

input:focus-visible {
  outline: none;
  border-color: var(--pri);
}

input::placeholder {
  color: var(--neu-50);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
