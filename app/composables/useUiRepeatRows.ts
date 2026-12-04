/**
 * Gemeinsame Zeilen-Logik für Listen mit Hinzufügen/Entfernen (UiRepeatList, UiInput type="list"):
 * Grenzen `min`/`max` und stabile Zeilen-Schlüssel, damit Fokus und DOM beim Entfernen nicht springen.
 *
 *   const { canAdd, canRemove, keys, addKey, removeKey } = useUiRepeatRows({
 *     items: () => items.value, min: () => props.min, max: () => props.max,
 *   })
 *   <div v-for="(item, i) in items" :key="keys[i]"> … </div>
 *   add():      addKey(); model.value = [...items, neu]
 *   removeAt(): removeKey(i); model.value = items ohne i
 */
import { computed, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

export interface UiRepeatRowsOptions {
  /** Aktuelle Einträge (Grundlage für `min`/`max`). */
  items: () => readonly unknown[]
  /** Anzahl gerenderter Zeilen, falls sie von `items` abweicht (z. B. eine leere Platzhalter-Zeile). Default: `items().length`. */
  rowCount?: () => number
  min: () => number
  max: () => number | null | undefined
}

export interface UiRepeatRows {
  canAdd: ComputedRef<boolean>
  canRemove: ComputedRef<boolean>
  /** Stabiler Schlüssel je Zeile (Index → Schlüssel). */
  keys: Ref<number[]>
  /** Schlüssel für eine neu angehängte Zeile (vor dem Modell-Update aufrufen). */
  addKey: () => void
  /** Schlüssel der entfernten Zeile austragen (vor dem Modell-Update aufrufen). */
  removeKey: (index: number) => void
}

export function useUiRepeatRows(opts: UiRepeatRowsOptions): UiRepeatRows {
  const canAdd = computed(() => {
    const max = opts.max()
    return max == null || opts.items().length < max
  })
  const canRemove = computed(() => opts.items().length > opts.min())

  let seq = 0
  const keys = ref<number[]>([])
  const count = opts.rowCount ?? (() => opts.items().length)
  watch(count, (n) => {
    while (keys.value.length < n) keys.value.push(++seq)
    if (keys.value.length > n) keys.value.length = n
  }, { immediate: true })

  return {
    canAdd,
    canRemove,
    keys,
    addKey: () => { keys.value.push(++seq) },
    removeKey: (i) => { keys.value.splice(i, 1) },
  }
}
