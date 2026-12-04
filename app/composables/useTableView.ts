import type { UiListFilterOption, UiListFilters, UiListTableDir } from '../utils/uiListTypes'
import { uiListFilterActive } from '../utils/uiListTypes'

/**
 * Sorting and column filters for `<UiListTable>`. The table only reports what the user chose
 * (v-model:sort, v-model:dir, v-model:filters); applying it to the rows is the page's job.
 *
 * This only orders and hides rows that the API returned. It never computes a figure.
 *
 * - `value(row, key)` is what a column sorts and range-filters by (defaults to `row[key]`).
 * - `label(row, key)` is what a value filter lists and matches (defaults to the value as text).
 */
export function useTableView<T extends object>(
  rows: () => T[],
  options: {
    sort?: string
    dir?: UiListTableDir
    value?: (row: T, key: string) => unknown
    label?: (row: T, key: string) => string
  } = {},
) {
  const value = options.value ?? ((row: T, key: string) => (row as Record<string, unknown>)[key])
  const label =
    options.label ??
    ((row: T, key: string) => {
      const v = value(row, key)
      return v === null || v === undefined || v === '' ? '–' : String(v)
    })

  const sort = ref(options.sort ?? '')
  const dir = ref<UiListTableDir>(options.dir ?? 'asc')
  const filters = ref<UiListFilters>({})

  const asNumber = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

  function compare(a: unknown, b: unknown): number {
    // Empty values always go last, whatever the direction.
    const emptyA = a === null || a === undefined || a === ''
    const emptyB = b === null || b === undefined || b === ''
    if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1
    if (typeof a === 'number' && typeof b === 'number') return a - b
    return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' })
  }

  function matches(row: T): boolean {
    for (const [key, f] of Object.entries(filters.value)) {
      if (!uiListFilterActive(f)) continue
      if (f.values?.length && !f.values.includes(label(row, key))) return false
      if (f.min != null || f.max != null) {
        const n = asNumber(value(row, key))
        if (n === null) return false
        if (f.min != null && n < f.min) return false
        if (f.max != null && n > f.max) return false
      }
    }
    return true
  }

  const shown = computed(() => {
    const list = rows().filter(matches)
    const key = sort.value
    if (!key) return list
    const sign = dir.value === 'desc' ? -1 : 1
    return list
      .map((row, index) => ({ row, index }))
      .sort((x, y) => {
        const a = value(x.row, key)
        const b = value(y.row, key)
        const emptyA = a === null || a === undefined || a === ''
        const emptyB = b === null || b === undefined || b === ''
        const c = emptyA || emptyB ? compare(a, b) : sign * compare(a, b)
        return c || x.index - y.index
      })
      .map((x) => x.row)
  })

  /** Distinct labels of a column with their counts, for the value filter. */
  function filterOptions(key: string): UiListFilterOption[] {
    const counts = new Map<string, number>()
    for (const row of rows()) {
      const l = label(row, key)
      counts.set(l, (counts.get(l) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
      .map(([l, count]) => ({ value: l, label: l, count }))
  }

  /** Smallest and largest number in a column, shown as a hint in the range filter. */
  function filterRange(key: string): { min: number; max: number } | null {
    const nums = rows()
      .map((row) => asNumber(value(row, key)))
      .filter((n): n is number => n !== null)
    return nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null
  }

  return { sort, dir, filters, shown, filterOptions, filterRange }
}
