// E-Mail-Feld mit `domainHint`: im Präfixmodus tippt man nur den Teil vor dem «@», die Domain hängt UiInput an
// (rechts als «@domain» angezeigt). Ein getipptes «@» oder der Umschalter wechselt in den Freimodus (ganze Adresse).
import { computed, ref } from 'vue'

/** Intern (UiInput): Präfix-/Freimodus des E-Mail-Felds mit `domainHint`. */
export function useUiInputEmail(
  props: { readonly type: string; readonly domainHint?: string | null; readonly modelValue?: string | number | string[] | null },
  emitValue: (value: unknown) => void,
) {
  const effectiveDomain = computed(() => props.domainHint || 'example.com')

  const initialFreeMode = !props.domainHint
    || (!!props.modelValue && !String(props.modelValue).endsWith(`@${props.domainHint}`))
  const emailFreeMode = ref(initialFreeMode)

  // prefix-mode is active when: type=email + domainHint given + not in free mode
  const emailPrefixActive = computed(() =>
    props.type === 'email' && !!props.domainHint && !emailFreeMode.value,
  )

  const emailPrefix = computed(() => {
    const val = String(props.modelValue ?? '')
    const at = val.indexOf('@')
    return at >= 0 ? val.slice(0, at) : val
  })

  function onPrefixInput(e: Event) {
    const raw = (e.target as HTMLInputElement).value
    if (raw.includes('@')) {
      emailFreeMode.value = true
      emitValue(raw)
      return
    }
    emitValue(raw ? `${raw}@${effectiveDomain.value}` : '')
  }

  /** Umschalter im Feld: Präfixmodus ↔ freie Adresse. */
  function toggleEmailMode() {
    emailFreeMode.value = !emailFreeMode.value
  }

  return { effectiveDomain, emailPrefixActive, emailPrefix, onPrefixInput, toggleEmailMode }
}
