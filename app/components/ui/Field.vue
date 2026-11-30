<script setup lang="ts">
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
    <label :for="id" :class="{ 'sr-only': hideLabel }">{{ label }}</label>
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
  gap: 4px;
  flex: 1;
  min-width: 0;
}

label {
  font-size: 0.9rem;
  font-weight: 550;
  color: var(--text-2);
}

input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font: inherit;
}

input::placeholder {
  color: var(--text-3);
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
