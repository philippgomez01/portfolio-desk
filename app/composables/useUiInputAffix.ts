// Beigaben des UiInput-Standardfelds: welche linke Beigabe (Präfix-Select, Präfix-Text/#prefix, Icon) und welche rechte
// (Suffix-Select, Suffix-Text/#suffix, #action, Aktionsknopf) gerendert wird — und ob das Label deshalb oben bleibt.
import { computed } from 'vue'
import type { Slots } from 'vue'

/** Intern (UiInput): Flags der Beigaben links/rechts aus Props und Slots. */
export function useUiInputAffix(
  props: {
    readonly type: string
    readonly prefix?: string
    readonly suffix?: string
    readonly icon?: string
    readonly prefixSelectOptions?: string[]
    readonly suffixSelectOptions?: string[]
    readonly actionIcon?: string
    readonly actionLabel?: string
  },
  slots: Slots,
) {
  const hasPrefixSelect = computed(() => !!props.prefixSelectOptions?.length)
  const hasSuffixSelect = computed(() => !!props.suffixSelectOptions?.length)
  const hasPrefix = computed(() => !hasPrefixSelect.value && (!!props.prefix || !!slots.prefix))
  const hasSuffix = computed(() => !hasSuffixSelect.value && (!!props.suffix || !!slots.suffix))
  const hasAction = computed(() => !!slots.action)
  const hasActionButton = computed(() => !!props.actionIcon || !!props.actionLabel)

  // `icon` prop wins when set (even '' — explicit opt-out); otherwise `search`
  // fields get the canonical search icon for free, unless a text prefix / slot
  // already claims the left adornment.
  const effectiveIcon = computed(() => {
    if (props.icon !== undefined) return props.icon || undefined
    if (props.type === 'search' && !hasPrefixSelect.value && !hasPrefix.value) return 'search'
    return undefined
  })
  const hasIconAdornment = computed(() => !hasPrefixSelect.value && !hasPrefix.value && !!effectiveIcon.value)
  // Mit linker Beigabe (Icon/Präfix/Select) liegt der Platz des Ruhe-Labels unter der
  // Beigabe → Label bleibt dauerhaft oben auf der Rahmenlinie (kein Überlappen).
  const labelPinned = computed(() => hasPrefix.value || hasPrefixSelect.value || hasIconAdornment.value)

  return { hasPrefixSelect, hasSuffixSelect, hasPrefix, hasSuffix, hasAction, hasActionButton, effectiveIcon, hasIconAdornment, labelPinned }
}
