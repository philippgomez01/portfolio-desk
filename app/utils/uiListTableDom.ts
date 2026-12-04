// Kleine DOM-Helfer der Listen-Tabelle (UiListTable und ihre Teile).

/** Gerät mit Maus/Hover (Kopf-Pille statt sichtbarem Menü-Knopf). */
export const uiListCanHover = () => typeof matchMedia === 'function' && matchMedia('(hover: hover)').matches

/** Wert für einen Attribut-Selektor escapen (CSS.escape, ohne CSS-API unverändert). */
export const uiListCssEscape = (v: string) => (typeof CSS !== 'undefined' && 'escape' in CSS ? CSS.escape(v) : v)
