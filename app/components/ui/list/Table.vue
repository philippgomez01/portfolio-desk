<!-- @kit gruppe="Tabellen/Listen / Tabelle" zweck="Listen-Tabelle mit Sortierung, Spaltenfiltern, Ansichten, Gruppen, Auswahl, Zeilen-Link und Inline-Bearbeiten." statt="Einfache Tabelle ohne Filter/Ansichten → UiDataTable; Tabellen-Baustein einer Mail → UiMailTableRows (intern in UiMailBlockEditor)" beispiel="<UiListTable :columns='[{ key: `name`, label: `Name` }]' :rows='rows' row-key='id' :row-to='(r) => `/kunden/${r.id}`' />" -->
<template>
  <div
    ref="rootEl" class="ui-list-table lt" :class="{ 'has-act': hasActions, 'has-pin': hasPin, 'has-pinned': hasPinned, 'is-scrolled': scrolled, 'is-grouped': isGrouped, 'is-sel': selectable, 'is-sel-active': selActive, 'is-compact': isCompact, 'is-bulk-m': mobileBulk, 'is-lp': rlActive }"
    :aria-busy="loading ? 'true' : undefined" :style="{ '--lt-cols': gridCols }" @keydown="onKeyEsc"
    @pointermove.passive="onHoverMove" @pointerleave="setHoverCell(null); setTrunc(null, null)"
    @pointerdown="rlActive ? rlDown($event) : undefined" @pointermove="rlActive ? rlMove($event) : undefined" @pointerup="rlActive ? rlCancel() : undefined"
    @pointercancel="rlActive ? rlCancel() : undefined" @click.capture="rlActive ? rlClick($event) : undefined" @contextmenu="rlActive ? rlContext($event) : undefined"
  >
    <div v-if="chips.length || addCols.length || chipsEnd || slots['chips-end']" class="lt-chips" :class="uiText('small')" role="group" :aria-label="L.filters">
      <span v-for="ch in chips" :key="ch.key" class="lt-chip" :class="{ 'open is-open': fKey === ch.key }">
        <!-- ui-kit: ok — Filter-Chip der Listen-Tabelle -->
        <button type="button" class="lt-chip-main" :title="`${L.filterCol}: ${ch.label}`" @click="openChip(ch.key, $event)"><span class="lt-chip-k">{{ ch.label }}:</span> {{ ch.text }}</button>
        <!-- ui-kit: ok — Chip entfernen -->
        <button type="button" class="lt-chip-x" :title="L.clearFilter" :aria-label="`${L.clearFilter}: ${ch.label}`" @click="clearCol(ch.key)"><UiIcon name="x" :size="12" /></button>
      </span>
      <!-- ui-kit: ok — Filter hinzufügen -->
      <button v-if="addCols.length" type="button" class="lt-addf" :class="{ 'open is-open': addOpen }" aria-haspopup="menu" :aria-expanded="addOpen" @click="toggleAdd"><UiIcon name="plus" :size="12" />{{ L.addFilter }}</button>
      <!-- ui-kit: ok — Alle Filter entfernen -->
      <button v-if="chips.length" type="button" class="lt-chip-all" @click="clearAllFilters">{{ L.clearAll }}</button>
      <div class="lt-chips-end"><slot name="chips-end" /></div>
    </div>
    <div v-if="selActive" class="lt-head lt-bulk" :class="uiText('table-head')" role="toolbar" :aria-label="selCountText">
      <span class="lt-sel lt-bulk-box" @click.capture="noteShift"><UiInputCheckbox :model-value="headState === 'all'" :indeterminate="headState === 'some'" @update:model-value="setHead"><span class="lt-vh">{{ L.selectAllRows }}</span></UiInputCheckbox></span>
      <span class="lt-bulk-count" :class="uiText('small-strong')" aria-live="polite" aria-atomic="true">{{ selCountText }}</span>
      <!-- ui-kit: ok — Link-Knopf «Alle X auswählen» -->
      <button v-if="canSelectMatching" type="button" class="lt-link lt-bulk-all" @click="onSelectAllMatching">{{ selMatchText }}</button>
      <div v-if="slots.bulk" class="lt-bulk-actions"><slot name="bulk" :keys="selected" :rows="bulkRows" :clear="clearSel" /></div>
      <UiButton class="lt-bulk-x" variant="ghost" icon="x" :title="L.clearSelection" :aria-label="L.clearSelection" @click="clearSel" />
    </div>
    <div
      ref="headEl" v-show="!selActive" class="lt-head" role="row" :class="{ 'is-resizing': resizing, 'is-dragging': dragKey }"
      @click.capture="onHeadClickCapture"
    >
      <div v-if="selectable" class="th-cell lt-sel th-sel" :style="selOrder">
        <span :class="uiText('small-strong')" @click.capture="noteShift"><UiInputCheckbox :model-value="headState === 'all'" :indeterminate="headState === 'some'" @update:model-value="setHead"><span class="lt-vh">{{ L.selectAllRows }}</span></UiInputCheckbox></span>
      </div>
      <!-- Kopf: Titel (Klick = sortieren) + nur AKTIVE Indikatoren (Sortierpfeil, Filter/Schloss, Pin); alle Werkzeuge im Spaltenmenü (▾, erscheint
           bei Hover/Fokus über dem Kopfende). Verschiebbare Spalten: den Kopf selbst ziehen. -->
      <div
        v-for="c in cols" :key="c.key" class="th-cell" :data-col="c.key" :style="[orderStyle(c.key), pinStyle(c)]"
        :class="[uiText('table-head'), pinClass(c), { 'is-drag-src': dragKey === c.key, 'th-right': c.align === 'right', 'is-filtered': !!c.filter && filterActive(c.key) && !isLocked(c.key), 'is-movable': c.movable, 'is-menu-open': mKey === c.key }]"
        @pointerdown="onHeadPointerDown($event, c)" @click="onHeadCellClick(c, $event)" @contextmenu="onHeadContext(c, $event)"
        @pointerenter="onHeadEnter(c, $event)" @pointerleave="headHide()"
      >
        <!-- ui-kit: ok — sortierbare Spaltenköpfe der Listen-Tabelle -->
        <button v-if="c.sortable" type="button" class="th" :class="{ 'on is-on': sort === c.key }" :aria-sort="ariaSort(c.key)" :aria-keyshortcuts="uiListHasColMenu(c) ? 'Alt+ArrowDown' : undefined" @click="sortBy(c)" @keydown="onHeadKey(c, $event)">
          <span class="th-label"><slot :name="`head-${c.key}`" :column="c">{{ c.label }}</slot></span>
          <UiIcon v-if="sort === c.key" class="th-sortind" :name="dir === 'asc' ? 'arrow-up' : 'arrow-down'" :size="13" />
        </button>
        <span v-else class="th th-static"><span class="th-label"><slot :name="`head-${c.key}`" :column="c">{{ c.label }}</slot></span></span>
        <span v-if="c.hint" class="th-hint" :title="c.hint" :aria-label="c.hint" role="img"><UiIcon name="info" :size="14" /></span>
        <!-- ui-kit: ok — aktiver Filter (bzw. Schloss der Ansicht) im Spaltenkopf, Klick öffnet den Filter -->
        <button
          v-if="c.filter && (isLocked(c.key) || filterActive(c.key))" type="button" class="th-filter" :class="{ 'on is-on': !isLocked(c.key), 'open is-open': fKey === c.key, 'is-locked': isLocked(c.key) }"
          :title="isLocked(c.key) ? lockedText : L.filterCol" :aria-label="`${isLocked(c.key) ? lockedText : L.filterCol}: ${c.label}`"
          :aria-haspopup="isLocked(c.key) ? undefined : 'dialog'" :aria-disabled="isLocked(c.key) || undefined" :aria-expanded="isLocked(c.key) ? undefined : fKey === c.key" @click.stop="onFunnel(c, $event)"
        ><UiIcon :name="isLocked(c.key) ? 'lock' : 'filter'" :size="13" /><UiCountBadge v-if="!isLocked(c.key) && filters[c.key]?.values?.length" class="th-fbadge" tone="info" size="sm" :count="filters[c.key]!.values!.length" /></button>
        <span v-if="c.pinned && c.pinnable" class="th-pinind" :title="L.pinnedCol" role="img" :aria-label="L.pinnedCol"><UiIcon name="pin" :size="13" /></span>
        <!-- ui-kit: ok — Spaltenmenü-Knopf im Spaltenkopf (Touch sichtbar; Maus: nur bei Tastaturfokus, sonst übernimmt die Kopf-Pille) -->
        <button
          v-if="uiListHasColMenu(c)" type="button" class="th-menu" :class="{ 'open is-open': mKey === c.key }" :title="L.colMenu" :aria-label="`${L.colMenu}: ${c.label}`"
          aria-haspopup="menu" :aria-expanded="mKey === c.key" @click.stop="openColMenu(c, $event.currentTarget as HTMLElement)"
        ><UiIcon name="chevron-down" :size="14" /></button>
        <span v-if="c.resizable" class="th-resize" :class="{ 'on is-on': resizing === c.key }" :title="L.resizeCol" @pointerdown.stop="onResizeStart($event, c.key)" @dblclick="autofit(c.key, $event)" @click.stop></span>
      </div>
      <div v-if="hasActions || hasPin" class="th-cell th-pin-cell" :class="[uiText('table-head'), { 'has-head-actions': hasHeadActions }]" :style="actOrder">
        <span v-if="hasHeadActions" class="th-head-actions"><slot name="head-actions" /></span>
        <!-- ui-kit: ok — Pin-Knopf (Spaltenauswahl) im Tabellenkopf -->
        <button v-if="columnsButton" type="button" class="th-pin" :title="L.columns" :aria-label="L.columns" @click="emit('columns')"><UiIcon name="pin" :size="14" /></button>
      </div>
    </div>
    <template v-if="showSkel">
      <div v-for="n in skeletonRows" :key="`sk${n}`" class="lt-row lt-skel" :class="{ 'is-odd': (n - 1) % 2 === 0 }" aria-hidden="true">
        <div v-if="selectable" class="lt-sel lt-sel-cell" :class="uiText('small')" :style="selOrder" />
        <div v-for="c in cols" :key="c.key" class="lt-cell" :data-col="c.key" :style="[orderStyle(c.key), pinStyle(c)]" :class="[cellClass(c), pinClass(c)]">
          <span class="lt-skel-bar" :class="uiText('small')" :style="{ width: `${50 + ((n * 17 + c.key.length * 11) % 40)}%` }" />
        </div>
        <div v-if="hasActions" class="lt-act" :class="uiText('small')" :style="actOrder" />
      </div>
    </template>
    <div v-else-if="showEmpty" class="lt-empty" :class="uiText('small')" role="status"><slot name="empty">{{ emptyText }}</slot></div>
    <template v-for="g in (showSkel || showEmpty ? [] : allGroups)" :key="g.key">
      <div v-if="g.label" class="lt-group" :class="[uiText('large-strong'), { 'has-sel': selectable }]">
        <span v-if="selectable" class="lt-group-box" @click.capture="noteShift"><UiInputCheckbox :model-value="groupState(g) === 'all'" :indeterminate="groupState(g) === 'some'" @update:model-value="setGroup(g)"><span class="lt-vh">{{ `${L.selectRow}: ${g.label}` }}</span></UiInputCheckbox></span>
        <slot name="group" :group="g">
          <span class="lt-g-name">{{ g.label }}</span>
          <span v-if="g.sub" class="lt-g-sub" :class="uiText('large')">{{ g.sub }}</span>
          <span class="lt-g-n">{{ g.items.length }}</span>
        </slot>
      </div>
      <div
        v-for="(row, i) in g.items" :key="rowId(row, i)" class="lt-row"
        :class="[uiText('table-cell'), { 'is-odd': g.label ? i % 2 === 1 : i % 2 === 0, 'in-group': !!g.label, 'is-link': !!rowTo?.(row), 'is-click': rowClickable(row), 'is-selected': selectable && selSetKeys.has(rowId(row, i)) }, rowClass?.(row)]"
        :aria-selected="selectable ? selSetKeys.has(rowId(row, i)) : undefined" :tabindex="rowClickable(row) ? 0 : undefined"
        @click="hasRowClick ? onRowActivate($event, row) : undefined" @keydown.enter.self="hasRowClick ? onRowEnter($event, row) : undefined"
        @click.capture="onRowCapture($event, rowId(row, i), row)"
        @pointerdown="selectable ? onRowPointerDown($event, rowId(row, i)) : undefined" @pointermove="selectable ? onRowPointerMove($event) : undefined"
        @pointerup="lpCancel" @pointercancel="lpCancel" @contextmenu="selectable ? onRowContext($event) : undefined"
      >
        <NuxtLink v-if="rowTo?.(row)" :to="rowTo(row)!" class="lt-hit" draggable="false" :aria-label="rowLabel?.(row)" />
        <div v-if="selectable" class="lt-sel lt-sel-cell" :style="selOrder" @click.capture="noteShift">
          <UiInputCheckbox :model-value="selSetKeys.has(rowId(row, i))" @update:model-value="onBoxToggle(rowId(row, i))"><span class="lt-vh">{{ selLabel(row) }}</span></UiInputCheckbox>
        </div>
        <div v-for="c in cols" :key="c.key" class="lt-cell" :data-col="c.key" :style="[orderStyle(c.key), pinStyle(c)]" :class="[cellClass(c), pinClass(c), { 'is-drag-col': dragKey === c.key }]">
          <UiListEditCell v-if="cellNative(c)" v-bind="cellBind(c, row)">
            <slot :name="`cell-${c.key}`" :row="row"><span class="lt-text">{{ valueOf(row, c.key) }}</span></slot>
          </UiListEditCell>
          <slot v-else :name="`cell-${c.key}`" :row="row"><span class="lt-text">{{ valueOf(row, c.key) }}</span></slot>
        </div>
        <div v-if="hasActions" class="lt-act" :style="actOrder"><slot name="actions" :row="row"><UiKebabMenu v-if="menuItems(row).length" :items="menuItems(row)" /></slot></div>
      </div>
    </template>
    <UiListQuickSheet
      v-if="nativeLp" v-model:open="qsOpen" :title="qsRow != null ? rowLabel?.(qsRow) : undefined" :fields="qsFields"
      :open-to="qsRow != null ? rowTo?.(qsRow) : undefined" :labels="labels"
    />
    <Teleport :to="floatingTarget">
      <div
        v-if="hCol && hItems.length" class="lt-headfloat" :class="{ 'is-below': hPos.below }" role="toolbar" data-ui-layer :aria-label="`${L.colMenu}: ${hCol.label}`"
        :style="{ left: `${hPos.left}px`, top: `${hPos.top}px` }" @pointerenter="headKeep" @pointerleave="headHide()" @pointerdown.stop @click.stop
      >
        <template v-for="(it, i) in hItems" :key="it.id">
          <span v-if="i > 0 && hItems[i - 1]!.group !== it.group" class="lt-headfloat-sep" aria-hidden="true" />
          <UiIconButton
            :icon="pillIcon(it)" :title="pillTitle(it)" :disabled="it.disabled" :class="{ 'is-on': it.on }"
            :aria-pressed="it.id === 'sort-asc' || it.id === 'sort-desc' || it.id === 'filter' ? !!it.on : undefined" @click.stop.prevent="runPill(it)"
          />
          <span
            v-if="hCol.movable && it.group === 'move' && hItems[i + 1]?.group !== 'move'" class="lt-headfloat-grip" :title="L.dragCol" aria-hidden="true"
            @pointerdown.stop="onGripPointerDown"
          ><UiIcon name="grip-vertical" :size="14" /></span>
        </template>
      </div>
      <div
        v-if="mCol" ref="mEl" class="lt-colmenu" role="menu" data-ui-layer :aria-label="`${L.colMenu}: ${mCol.label}`"
        :style="{ left: `${mPos.left}px`, width: `${MENU_W}px`, ...(mPos.top != null ? { top: `${mPos.top}px` } : { bottom: `${mPos.bottom}px` }) }" @keydown="onMenuKey"
      >
        <template v-for="(it, i) in mItems" :key="it.id">
          <div v-if="i > 0 && mItems[i - 1]!.group !== it.group" class="lt-colmenu-sep" role="separator" />
          <!-- ui-kit: ok — Eintrag im Spaltenmenü -->
          <button
            type="button" class="lt-colmenu-item" :class="{ 'on is-on': it.on }" :role="it.id === 'sort-asc' || it.id === 'sort-desc' ? 'menuitemradio' : 'menuitem'"
            :aria-checked="it.id === 'sort-asc' || it.id === 'sort-desc' ? !!it.on : undefined" :aria-disabled="it.disabled || undefined" tabindex="-1"
            :title="it.disabled && it.id === 'filter' ? lockedText : undefined" @click="runMenu(it)"
          >
            <UiIcon :name="it.disabled && it.id === 'filter' ? 'lock' : MENU_ICON[it.id]!" :size="14" />
            <span class="lt-colmenu-lbl" :class="it.on ? uiText('small-strong') : uiText('menu')">{{ menuLabel(it) }}</span>
            <UiIcon v-if="it.on" class="lt-colmenu-check" name="check" :size="13" />
          </button>
        </template>
      </div>
      <div v-if="addOpen" ref="addEl" class="lt-addmenu" :class="uiText('menu')" role="menu" data-ui-layer :aria-label="L.addFilter" :style="{ left: `${addPos.left}px`, top: `${addPos.top}px` }" @keydown="onAddKey">
        <!-- ui-kit: ok — Menüzeile «Filter hinzufügen» -->
        <button v-for="c in addCols" :key="c.key" type="button" class="lt-addmenu-item" role="menuitem" @click="pickAdd(c)"><span>{{ c.label }}</span><UiIcon v-if="filterActive(c.key)" name="check" :size="13" /></button>
      </div>
      <div v-if="fCol" ref="popEl" class="lt-pop" :class="{ 'is-up': fPos.up }" role="dialog" tabindex="-1" :aria-label="`${L.filterCol}: ${fCol.label}`" :style="popStyle" @keydown="onPopKey">
        <div class="lt-pop-head">
          <span class="lt-pop-title" :class="uiText('small-strong')" :title="fCol.label">{{ fCol.label }}</span>
          <div v-if="fCol.sortable" class="lt-pop-sort" :class="uiText('small')" role="group" :aria-label="L.sortAsc">
            <!-- ui-kit: ok — kompakter Sortier-Umschalter im Filter-Popover -->
            <button type="button" class="lt-ibtn" :class="{ 'on is-on': sort === fCol.key && dir === 'asc' }" :title="L.sortAsc" :aria-label="L.sortAsc" :aria-pressed="sort === fCol.key && dir === 'asc'" @click="sortTo(fCol.key, 'asc')"><UiIcon name="arrow-up" :size="14" /></button>
            <!-- ui-kit: ok — kompakter Sortier-Umschalter im Filter-Popover -->
            <button type="button" class="lt-ibtn" :class="{ 'on is-on': sort === fCol.key && dir === 'desc' }" :title="L.sortDesc" :aria-label="L.sortDesc" :aria-pressed="sort === fCol.key && dir === 'desc'" @click="sortTo(fCol.key, 'desc')"><UiIcon name="arrow-down" :size="14" /></button>
          </div>
        </div>
        <div class="lt-pop-body">
          <section v-if="hasValues(fCol)" class="lt-pop-sec lt-pop-vals">
            <div v-if="totalCount > SEARCH_MIN" class="lt-pop-search" :class="uiText('small')">
              <UiInput v-model="fSearch" type="search" :placeholder="L.filterSearch" />
            </div>
            <div v-if="shownOptions.length" class="lt-pop-all" :class="uiText('small')">
              <!-- ui-kit: ok — Alle auswählen (Tri-State-Zeile) -->
              <button type="button" class="lt-pop-allbtn" role="checkbox" :aria-checked="allState === 'all' ? 'true' : allState === 'some' ? 'mixed' : 'false'" @click="toggleAll">
                <span class="lt-box" :class="[uiText('body-strong'), { 'on is-on': allState !== 'none' }]"><UiIcon v-if="allState === 'all'" name="check" :size="11" /><UiIcon v-else-if="allState === 'some'" name="minus" :size="11" /></span>
                <span class="lt-pop-lbl" :class="uiText('body-strong')">{{ L.selectAll }}</span>
              </button>
              <span class="lt-pop-status">{{ selectedOfText }}</span>
            </div>
            <div v-if="shownOptions.length" class="lt-pop-list" role="listbox" aria-multiselectable="true" :aria-label="fCol.label">
              <div
                v-for="o in shownOptions" :key="o.value" class="lt-pop-opt" :class="{ 'is-zero': o.count === 0 }" role="option" tabindex="-1"
                :data-value="o.value" :aria-selected="selSet.has(o.value)" @click="toggleValue(o.value)"
              >
                <span class="lt-box" :class="[uiText('small'), { 'on is-on': selSet.has(o.value) }]"><UiIcon v-if="selSet.has(o.value)" name="check" :size="11" /></span>
                <span class="lt-pop-lbl" :class="uiText('small')" :title="o.label">{{ o.label }}</span>
                <span class="lt-pop-r" :class="uiText('small')">
                  <span v-if="o.count != null" class="lt-pop-n">{{ o.count }}</span>
                  <!-- ui-kit: ok — «Nur diesen Wert» -->
                  <button type="button" class="lt-only" @click.stop="onlyValue(o.value)">{{ L.only }}</button>
                </span>
              </div>
            </div>
            <p v-else class="lt-pop-empty" :class="uiText('small')">{{ L.noValues }}</p>
          </section>
          <section v-if="hasNumber(fCol)" class="lt-pop-sec lt-pop-num">
            <div class="lt-pop-nums" :class="uiText('small')">
              <UiInput type="number" :label="L.min" :placeholder="rangeOf(fCol.key) ? String(rangeOf(fCol.key)!.min) : undefined" :model-value="numMin" @update:model-value="onNumInput('min', $event)" />
              <UiInput type="number" :label="L.max" :placeholder="rangeOf(fCol.key) ? String(rangeOf(fCol.key)!.max) : undefined" :model-value="numMax" @update:model-value="onNumInput('max', $event)" />
            </div>
            <p v-if="rangeOf(fCol.key)" class="lt-pop-hint" :class="uiText('small')">{{ L.range }}: {{ fmtNum(rangeOf(fCol.key)!.min) }} – {{ fmtNum(rangeOf(fCol.key)!.max) }}</p>
            <div v-if="presetOk" class="lt-pop-presets" :class="uiText('small')">
              <!-- ui-kit: ok — Preset-Chip -->
              <button type="button" class="lt-preset" :class="{ 'on is-on': presetOn('zero') }" :aria-pressed="presetOn('zero')" @click="applyPreset('zero')">{{ L.isZero }}</button>
              <!-- ui-kit: ok — Preset-Chip -->
              <button type="button" class="lt-preset" :class="{ 'on is-on': presetOn('gt') }" :aria-pressed="presetOn('gt')" @click="applyPreset('gt')">{{ L.gtZero }}</button>
            </div>
          </section>
        </div>
        <div class="lt-pop-foot" :class="uiText('small')">
          <!-- ui-kit: ok — Filter zurücksetzen -->
          <button v-if="filterActive(fCol.key)" type="button" class="lt-link" @click="clearCol(fCol.key)">{{ L.clearFilter }}</button>
          <span v-else />
          <UiButton class="lt-pop-done" :class="uiText('small')" @click="closeFilter(true)">{{ L.done }}</UiButton>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
// Generische Listen-Tabelle: eine Karte mit Kopfzeile, Trennlinien und Zebra statt
// vieler Einzelkarten. Diese Datei hält Schnittstelle (Props/Models/Events/Slots/Expose), Template und CSS; die Logik steckt in Teilen
// (Karte «welche Datei macht was»: docs/hintergrund/listen-tabelle.md, Abschnitt «Aufbau von UiListTable»):
//   useUiListTableSelect (Bulk-Auswahl) · useUiListTableRows (Zeilen-Klick, Long-Press, Mobil) · useUiListTableCells (Zellen, Schnell-Sheet)
//   useUiListTableColDrag (Spalten ziehen) · useUiListTableFilter (Filter-Popover) · useUiListTableFilterChips (Chips, «+ Filter»)
//   useUiListTableColMenu (Spaltenmenü, Kopf-Pille) · useUiListTableHover (Hover-Zelle, Tooltip) · useUiListTableWidths (Breiten, Anheften)
// Kurzüberblick der Schnittstelle (Details im Kopf des jeweiligen Teils):
// - columns[{ key, label, width?, sortable?, firstDir?, align?, mobile?, movable?, resizable?, w?, hint?, pinned?, pinnable?, filter?, copy?, edit? }]
// - rows[] ODER groups[{ key, label, sub?, items }] (Gruppen-Kopfzeile je Gruppe)
// - Zell-Slots #cell-<key>="{ row }", Kopf-Slots #head-<key>="{ column }", Aktionen #actions="{ row }", #group="{ group }", #bulk, #empty,
//   #chips-end, #head-actions
// - v-model:sort / v-model:dir — sortieren tut der Aufrufer (Server oder computed); v-model:filters — filtern ebenfalls der Aufrufer.
// - `columnsButton` (Default false): quadratischer Pin-Knopf ganz rechts in der Kopfzeile (Webflow-CMS-Stil), Klick → emit `columns`
//   (Aufrufer öffnet die Spaltenauswahl). Mit #actions-Slot sitzt er in der Kopfzelle der Aktionsspalte, sonst in einer
//   zusätzlichen letzten Grid-Spalte (Breite = actionsWidth), die nur im Kopf befüllt ist. Desktop only (mobil ohne Kopfzeile).
// - Slot `#head-actions` (ohne Props, additiv): eigene Kopf-Aktionen (Icon-Knöpfe ~28px) in der sticky Pin-Zelle VOR dem Pin-Knopf, gleiche Zeile.
//   Erzeugt die Pin-Zelle auch ohne `columnsButton`; die Aktionsspalte wächst dann auf `minmax(actionsWidth, max-content)` (Zeilenzellen bleiben leer,
//   Inhalt wird nicht abgeschnitten, bleibt sticky rechts). Mit #actions/rowMenu steht der Slot in deren Kopfzelle. Mobil wie der Kopf ausgeblendet.
// - `rowMenu(row) => KebabItem[] | null | false | undefined` (opt-in): Zeilen-Kebab in der rechts fixierten Aktionsspalte (zählt wie #actions: `actionsWidth`,
//   Pin-Knopf in deren Kopfzelle; sticky right, opak per `background: inherit`). #actions-Slot bleibt Override. Leere Liste/null/false = Zelle leer.
// - rowTo(row) → ganze Zeile ist ein Link; Knöpfe/Links in Zellen liegen darüber.
// - Zellen-Aktionen `cellActions` ('inline' | 'float'): Default 'float' (seit 0.20.0 für ALLE Tabellen). 'float' = Kopieren/Stift als kleine Pille
//   AUSSERHALB der Zelle über deren rechter oberer Kante (Teleport, siehe EditCell `actions`) → der Zellwert bleibt beim Hover voll lesbar und klickbar;
//   höchstens eine Pille gleichzeitig, Einblenden nach ~150 ms Verweilen (uiListCellFloat). Klick auf die Pille öffnet nie die Zeile. 'inline' = Opt-in (alt). Wird per provide an alle UiListEditCells
//   (auch verschachtelte aus `#cell-<key>`) weitergereicht; eine EditCell mit eigener Prop `actions` überschreibt es.
// - Lade-/Leerzustand: `loading` → `skeletonRows` (Default 5) Skeleton-Zeilen im Grid, Kopf bleibt stehen (nur wenn noch keine Zeilen da sind; bei
//   Reload mit vorhandenen Zeilen bleiben diese stehen, `aria-busy` gesetzt). Leer (rows/alle Gruppen leer, nicht loading): Zeile über volle Breite
//   mit `emptyText` bzw. Slot `#empty` — nur KURZER Leertext, keine Erklär-Texte. Ohne beides bleibt die Tabelle wie bisher leer.
// - Popover/Menüs in Zellen: die Tabelle ist `overflow-x: auto` und schneidet absolut positionierte Popover ab. Popover daher an `body` teleportieren und
//   `position: fixed` per getBoundingClientRect() der Zelle positionieren (Muster: Filter-Popover `.lt-pop` unten). Kein eigener Kit-Baustein.
// - Typen: import type { UiListTableColumn } from '../../../utils/uiListTypes'
// - `headTools` ist seit 0.20.0 deprecated und ohne Wirkung (Prop bleibt, damit Aufrufer nicht brechen) — Werkzeuge stecken im Spaltenmenü.
// - Abgeschnittene Spaltentitel: beim Maus-Hover (`pointerenter`) auf den Kopf bekommt `.th-label` ein `title` mit dem vollen Titel, falls er überläuft
//   (Breite oder line-clamp-Höhe); sonst wird `title` entfernt (`utils/uiListHeadTitle.ts`).
// - Kompakt (`compact`, nur Desktop): Zeilen 12px/3px Padding, Kopftitel 10px und auf 2 Zeilen umbrochen; Zellen kürzen mit …; Kopf 36px hoch.
import { computed, provide, ref, useSlots } from 'vue'
import type { UiListTableColumn, UiListTableDir, UiListTableGroup, UiListLabels, UiListFilters, UiListFilterOption } from '../../../utils/uiListTypes'
import { UI_LIST_LABELS, uiListPinnedFirst } from '../../../utils/uiListTypes'
import UiCountBadge from '../CountBadge.vue'
import UiIcon from '../Icon.vue'
import UiKebabMenu from '../KebabMenu.vue'
import type { KebabItem } from '../KebabMenu.vue'
import UiButton from '../Button.vue'
import UiInput from '../input/Input.vue'
import UiInputCheckbox from '../input/Checkbox.vue'
import UiListEditCell from './EditCell.vue'
import UiListQuickSheet from './QuickSheet.vue'
import { uiListHasColMenu } from '../../../utils/uiListColMenu'
import type { UiListKey } from '../../../utils/uiListSelect'
import { uiListCssEscape } from '../../../utils/uiListTableDom'
import { uiClaimEscape } from '../../../composables/useUiModalLayer'
import { useFloatingTarget } from '../../../composables/useFloatingTarget'
import { useUiListTableSelect } from '../../../composables/useUiListTableSelect'
import { useUiListTableRows } from '../../../composables/useUiListTableRows'
import { useUiListTableCells } from '../../../composables/useUiListTableCells'
import { useUiListTableColDrag } from '../../../composables/useUiListTableColDrag'
import { useUiListTableFilter } from '../../../composables/useUiListTableFilter'
import { useUiListTableFilterChips } from '../../../composables/useUiListTableFilterChips'
import { useUiListTableColMenu } from '../../../composables/useUiListTableColMenu'
import { useUiListTableHover } from '../../../composables/useUiListTableHover'
import { useUiListTableWidths } from '../../../composables/useUiListTableWidths'
import type { UiListFitMode } from '../../../composables/useUiListTableWidths'
import { uiText } from '../../../utils/uiTextRoles'
const floatingTarget = useFloatingTarget()

const props = withDefaults(defineProps<{
  columns: UiListTableColumn[]
  rows?: any[]
  groups?: UiListTableGroup[]
  rowKey?: string
  rowTo?: (row: any) => string | undefined
  rowLabel?: (row: any) => string
  rowClass?: (row: any) => any
  /** Zeilen-Kebab in der rechts fixierten Aktionsspalte (zählt wie #actions; leer/null/false = Zelle leer). */
  rowMenu?: (row: any) => KebabItem[] | null | false | undefined
  /** Breite der Aktionsspalte (nur wenn #actions-Slot oder rowMenu da ist). */
  actionsWidth?: string
  minColWidth?: number
  /** Pin-Knopf rechts in der Kopfzeile (emit `columns`). */
  columnsButton?: boolean
  /** Werte-Optionen für Spalten mit `filter: 'values' | 'both'` (Labels + Zähler liefert der Aufrufer). */
  filterOptions?: (key: string) => UiListFilterOption[]
  /** Tatsächlicher Datenbereich einer Zahlen-Spalte (Platzhalter, Hinweis «Bereich», Presets). null = unbekannt. */
  filterRange?: (key: string) => { min: number; max: number } | null
  /** Chips der aktiven Filter oberhalb der Kopfzeile (Default an). */
  filterChips?: boolean
  /** Alle filterbaren Spalten (auch ausgeblendete): Chips für deren aktive Filter + Knopf «+ Filter» in der Chip-Zeile. */
  filterColumns?: { key: string; label: string; filter: 'values' | 'number' | 'both' }[]
  /** Chip-Zeile rendert auch, wenn nur der Slot `#chips-end` Inhalt hat. */
  chipsEnd?: boolean
  /** Spalten-Keys, deren Filter Teil der aktiven Preset-Ansicht sind (`views.lockedFilters`): kein Chip, nicht von «Alle entfernen» berührt, Trichter gesperrt. */
  lockedFilters?: string[]
  /** Name der Ansicht für den Hinweis am gesperrten Trichter (`views.activeName`). */
  lockedName?: string
  /** Auswahlspalte + Bulk-Leiste einschalten (v-model:selected). */
  selectable?: boolean
  /** Hover-Kopierknopf in jeder Zelle (Default an; pro Spalte `copy: false`). */
  cellCopy?: boolean
  /** Hover-Aktionen der Zellen: 'float' (Default) = Pille ausserhalb der Zelle, 'inline' = Knöpfe über dem Zellende. */
  cellActions?: 'inline' | 'float'
  /** @deprecated seit 0.20.0 ohne Wirkung — Kopf-Werkzeuge stecken im Spaltenmenü (▾), im Kopf stehen nur aktive Indikatoren. */
  headTools?: 'inline' | 'float'
  /** Touch: Long-Press auf eine Zeile öffnet ein Schnell-Sheet (nur ohne eigenen @row-longpress und ohne `selectable`). */
  quickSheet?: boolean
  /** Treffer gesamt (falls grösser als die geladenen Rows) — nur für «Alle X auswählen». */
  totalCount?: number
  /** Skeleton-Zeilen statt Inhalt, solange noch keine Zeilen da sind (Kopf bleibt). */
  loading?: boolean
  /** Anzahl Skeleton-Zeilen bei `loading` (Default 5). */
  skeletonRows?: number
  /** Kurzer Leertext (eine Zeile über volle Breite), wenn rows/groups leer sind. Alternativ Slot `#empty`. */
  emptyText?: string
  /** Kompakter Modus (Desktop): kleinere Schrift/Zeilen, Kopftitel wrappen auf 2 Zeilen (Mindestbreite = längstes Wort), Werkzeuge schmaler Spalten über dem Titel. */
  compact?: boolean
  /** Alle Spaltenbreiten einmalig setzen (`useUiListColumns().fitRequest`): `{ mode: 'head'|'content'|'tight', id }`; neuer `id` = neue Anfrage. */
  fitRequest?: { mode: 'head' | 'content' | 'tight'; id: number } | null
  /** Texte überschreiben (Partial von UiListLabels). */
  labels?: Partial<UiListLabels>
}>(), { rowKey: 'id', actionsWidth: '32px', minColWidth: 48, filterChips: true, selectable: false, cellCopy: true, quickSheet: true, skeletonRows: 5, compact: undefined })

// Kleinste Spaltenbreite beim Ziehen/Autofit (kompakt: deutlich kleiner, der Kopf liefert die echte Untergrenze über headMin).
// Zero-Wiring: `useUiListColumns().visible` trägt seinen Zustand (Dichte, Breiten-Anfrage) unsichtbar am Array — Props `compact`/`fitRequest`
// überschreiben ihn nur, wenn ein Tool sie bewusst setzt.
type UiListCtl = { compact?: boolean; fitRequest?: { mode: 'head' | 'content' | 'tight'; id: number } | null; setWidth?: (key: string, w: number) => void }
const ctl = computed(() => (props.columns as unknown as { __ui?: UiListCtl }).__ui)
const isCompact = computed(() => props.compact ?? ctl.value?.compact ?? false)
provide('ui-list-cell-actions', computed(() => props.cellActions ?? 'float'))
const minW = computed(() => isCompact.value ? Math.min(props.minColWidth, 32) : props.minColWidth)

const sort = defineModel<string>('sort', { default: '' })
const dir = defineModel<UiListTableDir>('dir', { default: 'asc' })
const filters = defineModel<UiListFilters>('filters', { default: () => ({}) })
const selected = defineModel<UiListKey[]>('selected', { default: () => [] })
const selectMode = defineModel<boolean>('selectMode', { default: false })
const emit = defineEmits<{
  move: [payload: { from: string; to: string; after: boolean }]
  resize: [payload: { key: string; w: number }]
  'reset-width': [key: string]
  pin: [key: string, pinned: boolean]
  columns: []
  'select-all-matching': []
  'row-longpress': [row: any]
  'row-click': [row: any, event: MouseEvent | KeyboardEvent]
}>()
const slots = useSlots()
const L = computed(() => ({ ...UI_LIST_LABELS, ...props.labels }))

const hasActions = computed(() => !!slots.actions || !!props.rowMenu)
const menuItems = (row: any) => (props.rowMenu?.(row) || []) as KebabItem[]
const hasHeadActions = computed(() => !!slots['head-actions'])
const hasPin = computed(() => (!!props.columnsButton || hasHeadActions.value) && !hasActions.value)
// Angeheftete Spalten immer zuerst (stabil); alle Render-/Drag-Logik läuft über `cols`.
const cols = computed(() => uiListPinnedFirst(props.columns))
const mainKey = computed(() => props.columns.find((c) => c.mobile === 'main')?.key ?? props.columns[0]?.key)
// Gruppierte Darstellung nur, wenn mindestens eine Gruppe ein Label hat.
const isGrouped = computed(() => !!props.groups?.some(g => g.label))
const allGroups = computed<UiListTableGroup[]>(() => props.groups ?? [{ key: '', label: '', items: props.rows ?? [] }])
const isEmpty = computed(() => allGroups.value.every((g) => !g.items.length))
const showSkel = computed(() => !!props.loading && isEmpty.value)
const showEmpty = computed(() => !props.loading && isEmpty.value && (!!slots.empty || !!props.emptyText))

function sortBy(c: UiListTableColumn) {
  if (sort.value === c.key) dir.value = dir.value === 'asc' ? 'desc' : 'asc'
  else { sort.value = c.key; dir.value = c.firstDir ?? 'asc' }
}
function sortTo(k: string, d: UiListTableDir) { sort.value = k; dir.value = d }
const ariaSort = (k: string) => sort.value === k ? (dir.value === 'asc' ? 'ascending' : 'descending') : undefined
const rowId = (row: any, i: number) => row?.[props.rowKey] ?? i
const rootEl = ref<HTMLElement | null>(null)
const headEl = ref<HTMLElement | null>(null)
const resizing = ref<string | null>(null)
function headCell(k: string) {
  return rootEl.value?.querySelector<HTMLElement>(`.th-cell[data-col="${uiListCssEscape(k)}"]`) ?? null
}

// Bulk-Auswahl
const {
  selSetKeys, selActive, bulkRows, headState, groupState, canSelectMatching, selCountText, selMatchText, selLabel,
  noteShift, clearSel, setHead, setGroup, toggleKey, onBoxToggle,
} = useUiListTableSelect({ props, selected, selectMode, allGroups, rowId, L })
function onKeyEsc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !selActive.value || e.defaultPrevented || fKey.value) return
  e.preventDefault()
  // Umgebender Dialog bleibt offen. Nicht, wenn ein Menü offen ist: das schliesst der Overlay-Stapel mit demselben ESC.
  const menuOpen = mKey.value || addOpen.value || (e.target as Element).closest?.('[aria-haspopup][aria-expanded="true"], details[open]')
  if (!menuOpen) uiClaimEscape(e)
  clearSel()
}
function onSelectAllMatching() { emit('select-all-matching') }

// Zellen + Schnell-Sheet, Zeilen-Bedienung (Klick, Long-Press, Mobil)
const { cellClass, valueOf, cellNative, cellBind, qsOpen, qsRow, openQuickSheet, qsFields } = useUiListTableCells({ props, slots, cols, mainKey })
const {
  nativeLp, hasRowClick, rowClickable, rlActive, mobileBulk, lpCancel, onRowPointerDown, onRowPointerMove, onRowContext, onRowCapture,
  onRowActivate, onRowEnter, rlDown, rlMove, rlClick, rlCancel, rlContext,
} = useUiListTableRows({ props, emit, rootEl, allGroups, selActive, selectMode, toggleKey, openQuickSheet })
defineExpose({ openQuickSheet: (row: any) => openQuickSheet(row, null), fitAll: (mode: UiListFitMode) => fitAll(mode) })

// Spaltenkopf ziehen (Vorschau-Reihenfolge, emit `move`)
const { dragKey, viewCols, orderStyle, selOrder, actOrder, onHeadPointerDown, onGripPointerDown, onHeadClickCapture, isHeadDragging } = useUiListTableColDrag({
  cols, rootEl, headEl, resizing, emit, onStart: () => { closeColMenu(); closeFilter() }, pillCol: () => hCol.value,
})
/** Klick auf freie Kopffläche (neben Titel/Indikatoren) sortiert wie der Titel. */
function onHeadCellClick(c: UiListTableColumn, e: MouseEvent) {
  if (c.sortable && e.target === e.currentTarget) sortBy(c)
}

// Excel-Filter (Popover), Chips + «+ Filter»
const filterApi = useUiListTableFilter({ props, filters, L })
const {
  SEARCH_MIN, fKey, fPos, fSearch, popEl, fCol, popStyle, filterActive, isLocked, lockedText, hasValues, hasNumber, rangeOf, fmtNum,
  numMin, numMax, onNumInput, presetOk, presetOn, applyPreset, onFunnel, closeFilter, clearCol, shownOptions, selSet, totalCount,
  selectedOfText, allState, toggleValue, onlyValue, toggleAll, onPopKey,
} = filterApi
const { openChip, addOpen, addEl, addPos, addCols, toggleAdd, pickAdd, onAddKey, chips, clearAllFilters } = useUiListTableFilterChips({ props, filters, f: filterApi, headCell })

// Spaltenmenü + Kopf-Pille
const {
  MENU_W, MENU_ICON, mKey, mPos, mEl, mCol, mItems, menuLabel, openColMenu, closeColMenu, runMenu, onMenuKey, onHeadKey, onHeadContext,
  hCol, hPos, hItems, onHeadEnter, headHide, headKeep, pillIcon, pillTitle, runPill,
} = useUiListTableColMenu({ cols, sort, dir, sortTo, f: filterApi, emit, headCell, resizing, dragKey, isHeadDragging })

// Hover-Zelle/Tooltip, Spaltenbreiten + angeheftete Spalten
const { setHoverCell, setTrunc, onHoverMove } = useUiListTableHover()
const { gridCols, hasPinned, scrolled, onResizeStart, autofit, fitAll, pinStyle, pinClass } = useUiListTableWidths({
  props, ctl, isCompact, minW, cols, viewCols, hasActions, hasPin, hasHeadActions, rootEl, headEl, resizing, dragKey, selActive, sort, dir,
  filters, filterActive, isLocked, headCell, emit,
})
</script>

<style scoped>
.lt { background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m); overflow-x: auto; }
.lt { --lt-cpx: 8px; --lt-gap-eff: max(0px, calc(var(--lt-gap, var(--space-m)) - 2 * var(--lt-cpx))); --lt-rpx: max(0px, calc(var(--space-m) - var(--lt-cpx))); }
.lt-head, .lt-row { display: grid; grid-template-columns: var(--lt-cols, 1fr); align-items: center; gap: var(--lt-gap-eff);
  padding: 0 max(0px, calc(var(--space-m) - var(--lt-cpx))); min-width: min-content; }
/* Einheitliches Zellen-Padding (pro Tool per --lt-cpx anpassbar); Kopf und Zellen gleich, Tönung füllt die ganze Spalte. */
.th-cell, .lt-cell { padding-inline: var(--lt-cpx); letter-spacing: inherit; }
.lt-head { height: 36px; letter-spacing: var(--tracking-wider); text-transform: uppercase;
  color: var(--neu); background: var(--bg-base); border-bottom: 1px solid var(--neu-25); }
.lt-group { display: flex; align-items: baseline; gap: var(--space-xs); padding: var(--space-xs) var(--space-m);
  background: color-mix(in srgb, var(--pri) 25%, var(--sur)); background-clip: padding-box;
  box-shadow: inset 3px 0 0 var(--pri);
  border-bottom: 1px solid var(--neu-25); color: var(--neu); }
/* Trennband zwischen Gruppen: Ende der vorigen Gruppe ist eindeutig. */
.lt-row + .lt-group { border-top: 12px solid var(--bg-base);
  box-shadow: 0 -1px 0 var(--neu-25), inset 0 1px 0 var(--neu-25), inset 3px 0 0 var(--pri); }
/* Zeilen einer Gruppe: dezenter Akzentstreifen, fluchtend mit dem Balken der Kopfzeile. */
.lt-row.in-group { box-shadow: inset 3px 0 0 var(--pri-25); }
.lt-g-sub { color: var(--neu); }
.lt-g-n { margin-left: auto; color: var(--neu); font-variant-numeric: tabular-nums; }

/* Eine Schriftgrösse für die ganze Zeile — Unterschiede nur über Gewicht/Farbe. */
.lt-row { position: relative; padding-top: var(--lt-py, var(--space-xs)); padding-bottom: var(--lt-py, var(--space-xs));
  color: var(--neu); transition: background 125ms ease; }
.lt-row + .lt-row { border-top: 1px solid var(--neu-25); }
/* Zebra-Streifen: jede zweite Zeile leicht getönt, damit das Auge in der Zeile bleibt. */
.lt-row.is-odd { background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
.lt-row:hover { background: color-mix(in srgb, var(--info) 25%, var(--sur)); }
/* Ganze Zeile klickbar über den Overlay-Link; Knöpfe/Links in Zellen liegen darüber. */
.lt-hit { position: absolute; inset: 0; z-index: 0; }
.lt-hit:focus-visible { outline: none; }
.lt-row:has(.lt-hit:focus-visible) { outline: 2px solid var(--info); outline-offset: -2px; }
.lt-row.is-click { cursor: pointer; }
.lt-row.is-click:focus-visible { outline: 2px solid var(--info); outline-offset: -2px; }
.th-hint { display: inline-flex; flex-shrink: 0; padding: 5px var(--space-xxs); color: var(--neu); cursor: help; line-height: 0; }
.th-hint:hover { color: var(--neu); }
.lt-skel .lt-cell { display: flex; align-items: center; min-height: 20px; }
.lt-skel-bar { display: block; height: 12px; max-width: 100%; border-radius: 6px; background: var(--fill-muted); animation: lt-skel 1.4s ease-in-out infinite; }
@keyframes lt-skel { 0%, 100% { opacity: .45; } 50% { opacity: .9; } }
@media (prefers-reduced-motion: reduce) { .lt-skel-bar { animation: none; } }
.lt-empty { position: sticky; left: 0; box-sizing: border-box; width: 100%; padding: var(--space-l, 24px) var(--space-m); text-align: center; color: var(--neu); }
.lt-cell :deep(:is(a, button, summary, .lt-raise)) { position: relative; z-index: 1; }
/* Zellinhalt rendert NIE über die Zellgrenze: horizontal abschneiden (clip erzeugt keinen Scroll-Container; vertikal bleibt alles sichtbar:
   Textarea-Editor, Fokus-Ringe, Mehrzeiler). Einzeiliger Text bekommt in UiListEditCell (.iec-view) bzw. .lt-text die Ellipse. */
.lt-cell { min-width: 0; overflow-x: clip; }
/* Link-Zeilen: Hover-Zelle per JS (onHoverMove), weil `.lt-hit` den echten :hover abfängt. */
.lt-cell.is-hover :deep(.iec .iec-acts) { display: inline-flex; }
/* Bearbeitbare Zelle (edit): dezente Tönung bei Hover als Hinweis — die Knöpfe selbst erscheinen als Pille (cellActions 'float'). Seitlich per Schatten
   in den Spaltenabstand verlängert; vertikal deckt die gestreckte Zelle die volle Zeilenhöhe. */
@media (hover: hover) {
  .lt-cell:has(.iec[data-editable]:not(.is-claimed)) { transition: background 125ms ease; }
  .lt-cell:has(.iec[data-editable]:not(.is-claimed)):is(:hover, .is-hover) { --lt-edit-tint: var(--info-25);
    background: var(--lt-edit-tint); }
}
/* UiListEditCell: Hover-Fläche = ganze Zelle (volle Zeilenhöhe). Die Zelle streckt sich über das Zeilen-Padding (negatives Margin),
   die Edit-Zelle gibt es als Padding zurück → Zeilenhöhe unverändert, Hover-Aktionen erscheinen überall in der Zelle. */
.lt-cell:has(> .iec:not(.is-always)) { align-self: stretch; display: flex; flex-direction: column; justify-content: center;
  margin-block: calc(-1 * var(--lt-py, var(--space-xs))); }
.lt-cell > :deep(.iec:not(.is-always)) { padding-block: var(--lt-py, var(--space-xs)); }
.lt-cell > :deep(.iec:not(.is-always) .iec-editor.is-area) { top: var(--lt-py, var(--space-xs)); }
.lt-right { text-align: right; font-variant-numeric: tabular-nums; }
.lt-text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--neu); }
.lt-act { position: relative; z-index: 1; display: flex; justify-content: flex-end; }
/* Offenes Menü über die Aktionsknöpfe der Folgezeilen heben. */
.lt-act:has(.kebab[open]) { z-index: 3; }

.th-cell { position: relative; display: flex; align-items: center; gap: 2px; min-width: 0; height: 100%; }
.th-pin-cell { position: sticky; right: var(--space-m); justify-content: center; z-index: 2; }
/* Schatten deckt den Randstreifen (padding-right) ab, damit beim Scrollen nichts durchscheint */
.th-pin-cell { align-items: center; background: var(--bg-base); box-shadow: var(--space-m) 0 0 0 var(--bg-base); }
.th-head-actions { display: inline-flex; align-items: center; gap: var(--space-xxs); margin-right: var(--space-xxs); flex-shrink: 0; }
.th-pin-cell.has-head-actions { justify-content: flex-end; white-space: nowrap; }
.th-head-actions :deep(button) { min-width: 28px; min-height: 28px; }
.th-pin { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; flex-shrink: 0; cursor: pointer; line-height: 0;
  color: var(--neu); background: none; border: 0; box-shadow: none; border-radius: var(--radius-s, 6px);
  transition: background var(--transition); }
.th-pin:hover { background: var(--fill-hover); }
.th-pin:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.th-right { justify-content: flex-end; }
/* Kopf: Titel + aktive Indikatoren im Fluss. Der Menü-Knopf (▾) steht IMMER im Fluss rechts neben Titel/Indikatoren (bei .th-right davor)
   und reserviert seine Breite; Maus: unsichtbar (opacity) bis Hover/Tastaturfokus/offenes Menü → nichts springt, Tab erreicht ihn.
   Zu schmal → der Titel kürzt per Ellipse, der Knopf bleibt sichtbar. Touch (hover: none): gedimmt sichtbar. */
.th-cell.is-movable { cursor: grab; user-select: none; }
.lt-head.is-dragging, .lt-head.is-dragging * { cursor: grabbing !important; user-select: none; }
.th-menu { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 22px; height: 22px; padding: 0;
  border: 0; border-radius: 4px; background: none; color: var(--neu); cursor: pointer; line-height: 0; transition: background var(--transition), opacity var(--transition); }
.th-menu:hover, .th-menu.is-open { background: var(--fill-hover); }
.th-menu:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
.th-menu { opacity: .5; margin-left: auto; }
.th-right .th-menu { order: -2; margin-left: 0; margin-right: auto; }
/* Maus: kein Knopf im Kopf (die Kopf-Pille zeigt die Werkzeuge über der Kopfkante). Für Tastatur bleibt er erreichbar: visuell versteckt,
   bei :focus-visible bzw. offenem Menü wieder im Fluss sichtbar. */
@media (hover: hover) {
  .th-menu:not(:focus-visible, .is-open) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); opacity: 0; pointer-events: none; }
}
/* Kopf-Pille: an body teleportiert, rechtsbündig über der oberen Kopfkante (bei wenig Platz oben darunter) — wie .iec-float der Zellen. */
.lt-headfloat { position: fixed; z-index: 8000; display: inline-flex; align-items: center; gap: 2px; padding: 2px; transform: translate(-100%, -100%);
  background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-s); box-shadow: var(--shadow-m, var(--shadow-s, none)); }
.lt-headfloat.is-below { transform: translateX(-100%); }
.lt-headfloat :deep(.icon-btn) { width: 26px; height: 26px; }
.lt-headfloat :deep(.icon-btn.is-on) { color: var(--info); background: var(--info-25); }
.lt-headfloat-grip { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 26px; border-radius: var(--radius-s); color: var(--neu); cursor: grab; touch-action: none; }
.lt-headfloat-grip:hover { background: var(--fill-hover); }
.lt-headfloat-grip:active { cursor: grabbing; }
.lt-headfloat-sep { width: 1px; height: 16px; margin: 0 2px; background: var(--neu-25); } /* neu-line */
.th { flex: 0 1 auto; display: inline-flex; align-items: center; gap: var(--space-xxs); min-width: 0; height: 100%; padding: 0; border: 0; background: none; font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; cursor: pointer; text-align: left; white-space: nowrap; }
.th-right .th-hint, .th-right .th-filter, .th-right .th-pinind { order: -1; }
.th-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.th:hover, .th.is-on { color: var(--neu); }
.th.is-on { color: var(--info); }
.th-static { cursor: inherit; }
.th:focus-visible { outline: 2px solid var(--pri); outline-offset: 2px; border-radius: 2px; }
/* Sortierpfeil: nur bei sortierter Spalte, im Titel-Knopf (Klick dreht die Richtung). */
.th-sortind { flex-shrink: 0; color: var(--info); }
.is-drag-src, .lt-cell.is-drag-col { background: var(--info-25); border-radius: 4px; }
.lt-head { position: relative; }
/* Filter-Indikator: nur bei aktivem Filter (gefüllt, Akzentfarbe, Zähler-Badge) bzw. Schloss der Preset-Ansicht. Klick öffnet den Filter. */
.th-filter { position: relative; display: inline-flex; flex-shrink: 0; padding: var(--space-xxs) 3px; border: 0; background: none; color: var(--info); cursor: pointer; border-radius: 4px; transition: background var(--transition); }
.th-filter.is-on :deep(.icon) { fill: currentColor; }
/* Filter-Zähler (UiCountBadge sm) eine Stufe kleiner: 14 px, Pille mit 3 px Innenabstand. */
.th-filter .th-fbadge { position: absolute; top: -3px; right: -5px; min-width: 14px; height: 14px; --ui-count-badge-pad: 3px; }
.th-cell.is-filtered .th { color: var(--info); }
.th-filter:hover { background: var(--fill-hover); }
.th-filter:focus-visible { outline: 2px solid var(--pri); outline-offset: 1px; }
/* Von der Preset-Ansicht festgelegt: Schloss statt Trichter, nicht klickbar (Hinweis im Tooltip). */
.th-filter.is-locked { opacity: .55; color: var(--neu); cursor: not-allowed; }
.th-filter.is-locked:hover { background: none; opacity: .8; }
/* Angeheftet: kleiner gefüllter Pin. */
.th-pinind { display: inline-flex; flex-shrink: 0; padding: var(--space-xxs) 2px; color: var(--info); line-height: 0; }
.th-pinind :deep(.icon) { fill: currentColor; }
/* Spaltenmenü (an body teleportiert): Look wie Filter-Popover / «+ Filter»-Menü. */
.lt-colmenu { position: fixed; z-index: 1000; display: flex; flex-direction: column; padding: var(--space-xxs); background: var(--sur); border: 1px solid var(--neu-25);
  border-radius: var(--radius-m); box-shadow: var(--shadow-l, var(--shadow-m)); }
.lt-colmenu-item { display: flex; align-items: center; gap: var(--space-xs); width: 100%; min-height: 32px; padding: 0 var(--space-xs); border: 0; border-radius: var(--radius-s, 6px);
  background: none; color: var(--neu); font-family: inherit; text-align: left; cursor: pointer; }
.lt-colmenu-item:hover, .lt-colmenu-item:focus-visible { background: var(--fill-hover); outline: none; }
.lt-colmenu-item.is-on { color: var(--info); }
.lt-colmenu-item[aria-disabled="true"] { opacity: .55; cursor: not-allowed; }
.lt-colmenu-item[aria-disabled="true"]:hover { background: none; }
.lt-colmenu-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lt-colmenu-check { flex-shrink: 0; }
.lt-colmenu-sep { height: 1px; margin: var(--space-xxs) 2px; background: var(--neu-25); } /* neu-line */
@media (pointer: coarse) { .lt-colmenu-item { min-height: 44px; } }
/* Breite ziehen: Griffzone mittig im Spaltenabstand rechts. */
.th-resize { position: absolute; z-index: 1; top: 0; bottom: 0; right: calc(var(--lt-gap-eff) / -2 - 5px); width: 10px; cursor: col-resize; touch-action: none; }
.th-resize::after { content: ''; position: absolute; left: 4px; top: 8px; bottom: 8px; width: 2px; border-radius: 1px; background: var(--neu-50); opacity: 0; transition: opacity var(--transition); } /* neu-line */
.lt-head:hover .th-resize::after { opacity: 1; }
.th-resize:hover::after, .th-resize.is-on::after { opacity: 1; background: var(--info); }
.lt-head.is-resizing, .lt-head.is-resizing * { cursor: col-resize !important; user-select: none; }
.lt-head.is-dragging .th-resize { display: none; }

/* Kompakter Modus (Desktop, Prop `compact`): dichte Zeilen, kleine Kopftitel mit 2-Zeilen-Umbruch (Mindestbreite = längstes Wort). Indikatoren
   stehen neben dem Titel, der Menü-Knopf liegt wie sonst bei Hover über dem Kopfende. Zellen kürzen mit … (.lt-cell clippt, .lt-text/EditCell Ellipse). */
@media (min-width: 721px) {
  .lt.is-compact { --lt-py: 3px; --lt-gap: 14px; --lt-cpx: 4px; width: max-content; max-width: 100%; }
  .lt.is-compact .lt-row { font-size: var(--p-xs); }
  .lt.is-compact .lt-head { height: 36px; font-size: var(--p-xxs); letter-spacing: var(--tracking-wide); line-height: var(--lh-tight); }
  .lt.is-compact .th { white-space: normal; text-align: left; }
  .lt.is-compact .th-right .th { text-align: right; justify-content: flex-end; }
  .lt.is-compact .th-label { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; white-space: normal; text-overflow: ellipsis; }
  .lt.is-compact .th-menu { width: 18px; height: 18px; }
  .lt.is-compact .lt-cell { white-space: nowrap; text-overflow: ellipsis; }
  .lt.is-compact .lt-sel, .lt.is-compact .th-sel { align-self: center; }
}

/* Bulk-Auswahl: Checkbox-Spalte links (sticky, reicht über den Zeilen-Rand), Bulk-Leiste ersetzt den Kopf. */
.lt { --lt-sel-w: 28px; }
.lt-vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.lt-sel { position: sticky; left: 0; z-index: 2; display: flex; align-items: center; height: 100%; min-width: 0;
  margin-left: calc(-1 * max(0px, var(--space-m) - var(--lt-cpx))); padding-left: max(0px, calc(var(--space-m) - var(--lt-cpx))); background: inherit; }
.lt-sel :deep(label.check), .lt-group-box :deep(label.check), .lt-bulk :deep(label.check) { gap: 0; }
.lt-sel :deep(.check-label), .lt-group-box :deep(.check-label), .lt-bulk :deep(.check-label) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.lt-sel-cell :deep(label.check) { opacity: 0; transition: opacity var(--transition); }
.lt-row:hover .lt-sel-cell :deep(label.check), .lt-row:focus-within .lt-sel-cell :deep(label.check), .lt.is-sel-active .lt-sel-cell :deep(label.check) { opacity: 1; }
@media (hover: none) { .lt-sel-cell :deep(label.check) { opacity: 1; } }
.lt-group-box { display: inline-flex; align-self: center; flex-shrink: 0; }
.lt-row.is-selected, .lt-row.is-selected:hover { background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
.lt-bulk { display: flex; align-items: center; gap: var(--space-m); position: sticky; left: 0; z-index: 3; text-transform: none; letter-spacing: var(--tracking-normal);
  color: var(--neu); background: color-mix(in srgb, var(--pri) 25%, var(--sur)); }
.lt-bulk .lt-sel { flex: none; position: static; margin: 0; padding: 0; width: auto; height: auto; background: none; }
.lt-bulk-count { white-space: nowrap; font-variant-numeric: tabular-nums; letter-spacing: inherit; }
.lt-bulk-all { flex: none; }
.lt-bulk-actions { display: flex; align-items: center; gap: var(--spacing-xs); margin-left: auto; min-width: 0; }
.lt-bulk-x { flex: none; margin-left: auto; }
.lt-bulk-actions + .lt-bulk-x { margin-left: 0; }
.lt-bulk :deep(.btn) { min-height: 28px; height: 28px; }

/* Mobil: keine Spalten — Hauptspalte volle Breite (Aktionen rechts daneben),
   Meta-Spalten als eine Zeile darunter; rechtsbündige Meta ans Zeilenende. */
@media (max-width: 720px) {
  .lt-head { display: none; }
  /* Einheitlicher Hintergrund + Haarlinien (iOS-Liste): kein Zebra, das wie eine Auswahl wirkt. */
  .lt-row.is-odd:not(.is-selected) { background: var(--sur); }
  .lt-row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-xxs) var(--space-xs); padding: var(--space-s); min-width: 0; }
  .lt-main { flex: 1 1 100%; order: 0; }
  .lt.has-act .lt-main { flex-basis: calc(100% - 40px); }
  .lt-act { order: 1; align-self: flex-start; margin: -4px -6px 0 auto; }
  .lt-meta { order: 2; flex: 0 1 auto; }
  .lt-meta.lt-right { margin-left: auto; }
  .lt-meta.lt-right ~ .lt-meta.lt-right { margin-left: 0; }
  .lt-mhide, .lt-cell.lt-mhide, .lt-cell.lt-mhide:has(> .iec), .lt-cell.lt-mhide.lt-pin { display: none; }
  .lt-group { padding: var(--space-xs) var(--space-s); }
  .lt.is-sel .lt-sel-cell { display: none; }
  .lt.is-sel-active .lt-sel-cell { display: flex; order: -1; flex: 0 0 auto; position: static; margin: 0; padding: 0; width: auto; height: auto; background: none; }
  .lt.is-sel-active .lt-main { flex-basis: calc(100% - 36px); }
  .lt.is-sel-active.has-act .lt-main { flex-basis: calc(100% - 76px); }
  .lt.is-sel:not(.is-sel-active) .lt-group-box { display: none; }
  .lt.is-sel .lt-row { -webkit-touch-callout: none; user-select: none; }
  .lt-head.lt-bulk { display: flex; position: fixed; left: 0; right: 0; bottom: var(--bottomnav-h, 0px); z-index: 60; height: auto; min-height: 52px; flex-wrap: nowrap; gap: var(--space-xs);
    padding: var(--space-xs) var(--space-s) calc(var(--space-xs) + var(--safe-bottom)); min-width: 0; background: var(--sur);
    border-top: 1px solid var(--neu-25); border-bottom: 0; box-shadow: var(--shadow-l); }
  .lt-bulk-actions { flex: 1 1 auto; overflow-x: auto; flex-wrap: nowrap; white-space: nowrap; scrollbar-width: none; justify-content: flex-start; }
  .lt-bulk-actions::-webkit-scrollbar { display: none; }
  .lt-bulk-actions > * { flex: none; }
  .lt-bulk-actions + .lt-bulk-x { margin-left: 0; }
  html.ui-has-bottom-nav .lt-head.lt-bulk { padding-bottom: var(--space-xs); }
  .lt.is-bulk-m { margin-bottom: calc(var(--bottomnav-h, 0px) + 64px + var(--safe-bottom)); }
  html.ui-has-bottom-nav .lt.is-bulk-m { margin-bottom: calc(var(--bottomnav-h, 0px) + 64px); }
}
@media (hover: none) {
  .lt-row:active { background: var(--bg-base); }
  .lt.is-lp .lt-row { -webkit-touch-callout: none; user-select: none; }
  .lt.is-lp .lt-row :is(a, img), .lt.is-lp .lt-hit { -webkit-user-drag: none; -webkit-touch-callout: none; }
}

/* Angeheftete Spalten (nur Desktop-Grid): sticky links, opak über `background: inherit` (Zeile/Kopf: Zebra, Hover, Selected, rowClass).
   ::after deckt die Lücke (gap) links der Zelle, ::before auf der letzten rechts + Schatten, sobald gescrollt wird. */
@media (min-width: 721px) {
  /* overflow: visible — `.lt-cell { overflow-x: clip }` würde die ::after/::before-Gap-Abdeckung (ausserhalb der Zellbox) abschneiden, dann scheint
     weggescrollter Inhalt in den Lücken durch. Inhalt bleibt über max-width der Kinder in der Zelle. */
  .lt-pin { position: sticky; left: var(--lt-pl, 0px); z-index: 2; background: inherit; overflow: visible; }
  .lt-pin > :deep(*) { max-width: 100%; }
  /* Auswahl-Spalte: Lücke rechts davon decken (ohne angeheftete Spalten gäbe es sonst keine Abdeckung). */
  .lt-sel-cell { position: sticky; }
  /* Abdeckungen sind GENAU so breit wie die Lücke (`--lt-gap-eff`; links der ersten Spalte der Zeilen-Rand `--lt-rpx`) — nie breiter, sonst
     überdecken sie den Anfang der Nachbarspalte (0.21.0: Lücke schrumpfte durchs Zellen-Padding, Abdeckung blieb 16px → «ERMIETER»). */
  .lt-sel-cell::after { content: ''; position: absolute; top: 0; bottom: 0; right: calc(-1 * var(--lt-gap-eff)); width: var(--lt-gap-eff); background: inherit; pointer-events: none; }
  .lt-pin::after, .lt-pin-last::before { content: ''; position: absolute; top: 0; bottom: 0; width: var(--lt-gap-eff); background: inherit; pointer-events: none; }
  .lt-pin::after { left: calc(-1 * var(--lt-gap-eff)); }
  .lt-pin-first::after { left: calc(-1 * var(--lt-rpx)); width: var(--lt-rpx); }
  .lt-sel ~ .lt-pin-first::after { left: calc(-1 * var(--lt-gap-eff)); width: var(--lt-gap-eff); }
  .lt-pin-last::before { right: calc(-1 * var(--lt-gap-eff)); transition: box-shadow var(--transition); }
  /* Breiten-Griff der angehefteten Spalte liegt über der Nachbarspalte (sonst nicht greifbar) */
  .th-cell.lt-pin { z-index: 3; }
  .lt.is-scrolled .lt-pin-last::before { box-shadow: 6px 0 8px -4px var(--neu-25), 1px 0 0 var(--neu-25); }
  .lt-row > .lt-pin { background: inherit; }
  /* Klicks auf Text fallen durch zum Zeilen-Link; Interaktives bleibt bedienbar. */
  .lt-row.is-link > .lt-pin { pointer-events: none; }
  .lt-row.is-link > .lt-pin :deep(:is(a, button, summary, input, select, textarea, label, .lt-raise)) { pointer-events: auto; }
  .lt-pin:has(details[open], [aria-expanded="true"]) { z-index: 4; }
  /* Aktionsspalte rechts fixiert (wie die Pin-Kopfzelle): opak über inherit, ::before deckt die Lücke links, ::after den Randstreifen rechts. */
  .lt-act { position: sticky; right: var(--space-m); z-index: 2; background: inherit; }
  .lt-act:has(.kebab[open]) { z-index: 4; }
  .lt-act::before, .lt-act::after { content: ''; position: absolute; top: 0; bottom: 0; width: var(--space-m); background: inherit; pointer-events: none; }
  .lt-act::before { left: calc(-1 * var(--space-m)); }
  .lt-act::after { right: calc(-1 * var(--space-m)); }
  .lt-row.is-link > .lt-act { pointer-events: none; }
  .lt-row.is-link > .lt-act :deep(:is(a, button, summary, input, select, textarea, label, .kebab)) { pointer-events: auto; }
  .lt.has-pinned .lt-group { position: sticky; left: 0; z-index: 2; }
}

/* Aktive-Filter-Chips über der Kopfzeile. */
.lt-chips { position: sticky; left: 0; box-sizing: border-box; width: 100%; /* bei horizontal scrollender Tabelle immer volle sichtbare Breite */ display: flex; flex-wrap: wrap; align-items: center; gap: var(--spacing-xs); padding: var(--spacing-xs) var(--space-m); background: color-mix(in srgb, var(--info) 25%, var(--sur)); border-bottom: 1px solid var(--neu-25); }
.lt-chip { display: inline-flex; align-items: stretch; max-width: 100%; border: 1px solid color-mix(in srgb, var(--info) 25%, var(--neu-25)); border-radius: var(--radius-pill); background: var(--sur); color: var(--neu); overflow: hidden; }
.lt-chip.is-open { border-color: var(--info); }
.lt-chip-main, .lt-chip-x, .lt-chip-all { font: inherit; color: inherit; background: none; border: 0; cursor: pointer; }
.lt-chip-main { min-width: 0; padding: 3px var(--space-xxs) 3px 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lt-chip-main:hover { background: var(--info-25); }
.lt-chip-k { color: var(--neu); }
.lt-chip-x { display: inline-flex; align-items: center; padding: 0 7px 0 var(--space-xxs); color: var(--neu); }
.lt-chip-x:hover { color: var(--neu); background: var(--info-25); }
.lt-chip-all { padding: 3px var(--spacing-xs); color: var(--info); border-radius: 4px; }
.lt-chip-all:hover { text-decoration: underline; }
.lt-chip-main:focus-visible, .lt-chip-x:focus-visible, .lt-chip-all:focus-visible { outline: 2px solid var(--pri); outline-offset: -2px; }
.lt-chips-end { margin-left: auto; display: flex; align-items: center; gap: var(--spacing-xs); flex-shrink: 0; }
.lt-chips-end:empty { display: none; }
.lt-chips:not(:has(> :not(.lt-chips-end:empty))) { display: none; } /* nur leerer #chips-end-Slot → Zeile unsichtbar */
.lt-addf { display: inline-flex; align-items: center; gap: var(--space-xxs); flex-shrink: 0; padding: 3px 10px; font: inherit; color: var(--neu); background: none; border: 1px dashed var(--neu-25); border-radius: var(--radius-pill); cursor: pointer; white-space: nowrap; }
.lt-addf:hover, .lt-addf.is-open { color: var(--neu); border-color: var(--info); }
.lt-addf:focus-visible { outline: 2px solid var(--pri); outline-offset: -2px; }
.lt-addmenu { position: fixed; z-index: var(--z-popover, 2200); min-width: 200px; max-width: 280px; max-height: 50vh; overflow-y: auto; padding: var(--space-xxs); background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m); box-shadow: var(--shadow-l); color: var(--neu); }
.lt-addmenu-item { display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs); width: 100%; min-height: 32px; padding: 0 var(--space-xs); border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: var(--radius-s, 6px); }
.lt-addmenu-item:hover, .lt-addmenu-item:focus-visible { background: var(--fill-hover); outline: none; }
@media (max-width: 720px) {
  .lt-chips { padding: var(--spacing-xs) var(--space-s); flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .lt-chips::-webkit-scrollbar { display: none; }
  .lt-chip, .lt-chip-all { flex-shrink: 0; }
  .lt-chip-main { max-width: 60vw; }
  /* Touch ≥ 44px: Chips bleiben optisch kompakt, die Trefferfläche reicht per ::after in die Zeilen-Polsterung. */
  .lt-chips { padding-block: var(--space-xs); }
  .lt-chip { overflow: visible; }
  .lt-chip-main { border-radius: var(--radius-pill) 0 0 var(--radius-pill); }
  .lt-chip-x { border-radius: 0 var(--radius-pill) var(--radius-pill) 0; }
  .lt-chip-main, .lt-chip-x, .lt-chip-all, .lt-addf { position: relative; }
  .lt-chip-main::after, .lt-chip-x::after, .lt-chip-all::after, .lt-addf::after { content: ''; position: absolute; inset: -8px -2px; }
  .lt-chip-x { min-width: 28px; justify-content: center; }
}

/* Filter-Popover (an body teleportiert, scoped greift trotzdem). */
.lt-pop { position: fixed; z-index: var(--z-popover, 2200); display: flex; flex-direction: column; background: var(--sur); border: 1px solid var(--neu-25); border-radius: var(--radius-m); box-shadow: var(--shadow-l); color: var(--neu); text-transform: none; letter-spacing: var(--tracking-normal); outline: none; overflow: hidden; animation: lt-pop-in .14s ease-out; }
.lt-pop.is-up { --lt-pop-dy: 4px; }
@keyframes lt-pop-in { from { opacity: 0; transform: translateY(var(--lt-pop-dy, -4px)); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .lt-pop { animation: none; } }
.lt-pop-head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-xs); padding: var(--spacing-xs) var(--space-xs); min-height: 40px; border-bottom: 1px solid var(--neu-25); }
.lt-pop-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: inherit; }
.lt-pop-sort { display: inline-flex; gap: 2px; padding: 2px; flex-shrink: 0; background: var(--bg-base); border-radius: var(--radius-s, 6px); letter-spacing: inherit; }
.lt-ibtn { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--neu); cursor: pointer; transition: background var(--transition), color var(--transition); }
.lt-ibtn:hover { color: var(--neu); background: var(--fill-hover); }
.lt-ibtn.is-on { background: var(--sur); color: var(--info); box-shadow: 0 0 0 1px var(--neu-25); }
.lt-ibtn:focus-visible, .lt-pop-allbtn:focus-visible, .lt-link:focus-visible, .lt-only:focus-visible, .lt-preset:focus-visible, .lt-pop-opt:focus-visible { outline: 2px solid var(--pri); outline-offset: -2px; }
.lt-pop-body { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
.lt-pop-sec { display: flex; flex-direction: column; gap: var(--spacing-xs); padding: var(--spacing-xs); }
.lt-pop-sec + .lt-pop-sec { border-top: 1px solid var(--neu-25); }
.lt-pop-search { padding: var(--spacing-xs) var(--spacing-xs) 2px; letter-spacing: inherit; }
.lt-pop-all { display: flex; align-items: center; gap: var(--space-xs); padding: 0 var(--space-xs) 0 0; border-bottom: 1px solid var(--neu-25); padding-bottom: var(--spacing-xs); margin-bottom: 2px; letter-spacing: inherit; }
.lt-pop-allbtn { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--space-xs); height: 32px; padding: 0 var(--space-xs); border: 0; border-radius: var(--radius-s, 6px); background: none; font-family: inherit; color: inherit; text-align: left; cursor: pointer; }
.lt-pop-allbtn:hover, .lt-pop-opt:hover, .lt-pop-opt:focus-visible { background: var(--fill-hover); }
.lt-pop-status { color: var(--neu); font-variant-numeric: tabular-nums; white-space: nowrap; }
.lt-link { padding: 2px var(--space-xxs); border: 0; border-radius: 4px; background: none; font: inherit; color: var(--info); cursor: pointer; white-space: nowrap; }
.lt-link:hover { text-decoration: underline; }
.lt-box { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; width: 16px; height: 16px; border: 1.5px solid var(--neu-50); border-radius: 4px; background: var(--sur); color: var(--sur); transition: background var(--transition), border-color var(--transition); letter-spacing: inherit; }
.lt-box.is-on { background: var(--info); border-color: var(--info); }
.lt-pop-list { max-height: 280px; overflow-y: auto; display: flex; flex-direction: column; }
.lt-pop-opt { display: flex; align-items: center; gap: var(--space-xs); min-width: 0; height: 32px; flex-shrink: 0; padding: 0 var(--space-xs); border-radius: var(--radius-s, 6px); cursor: pointer; outline: none; }
.lt-pop-opt.is-zero { opacity: .5; }
.lt-pop-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: inherit; }
.lt-pop-r { display: grid; align-items: center; justify-items: end; flex-shrink: 0; letter-spacing: inherit; }
.lt-pop-r > * { grid-area: 1 / 1; }
.lt-pop-n { color: var(--neu); font-variant-numeric: tabular-nums; transition: opacity var(--transition); }
.lt-only { padding: 1px var(--spacing-xs); border: 0; border-radius: 4px; background: var(--sur); font: inherit; color: var(--info); cursor: pointer; opacity: 0; pointer-events: none; box-shadow: 0 0 0 1px var(--neu-25); }
.lt-pop-opt:hover .lt-only, .lt-pop-opt:focus-visible .lt-only, .lt-only:focus-visible { opacity: 1; pointer-events: auto; }
.lt-pop-opt:hover .lt-pop-n, .lt-pop-opt:focus-visible .lt-pop-n { opacity: 0; }
.lt-only:hover { background: var(--info); color: var(--sur); }
@media (hover: none) { .lt-only { display: none; } .lt-pop-opt:hover .lt-pop-n { opacity: 1; } }
.lt-pop-empty { margin: 0; padding: var(--space-xs); color: var(--neu); text-align: center; letter-spacing: inherit; }
.lt-pop-num { padding: calc(var(--space-xs) + 10px) var(--space-xs) var(--space-xs); gap: var(--space-xs); }
.lt-pop-nums { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-xs); letter-spacing: inherit; }
.lt-pop-hint { margin: 0; color: var(--neu); font-variant-numeric: tabular-nums; letter-spacing: inherit; }
.lt-pop-presets { display: flex; gap: var(--spacing-xs); letter-spacing: inherit; }
.lt-preset { padding: 2px 10px; border: 1px solid var(--neu-50); border-radius: var(--radius-pill); background: none; font: inherit; color: var(--neu); cursor: pointer; font-variant-numeric: tabular-nums; }
.lt-preset:hover { border-color: var(--info); color: var(--info); }
.lt-preset.is-on { border-color: var(--info); background: var(--info-25); color: var(--info); }
.lt-pop-foot { display: flex; justify-content: space-between; align-items: center; gap: var(--space-xs); padding: var(--spacing-xs) var(--space-xs); border-top: 1px solid var(--neu-25); background: var(--sur); letter-spacing: inherit; }
.lt-pop-done { padding: 5px 14px; letter-spacing: inherit; }
</style>

<style>
/* Nicht scoped: Basis-Hintergrund (Spezifität 0), damit die sticky Auswahl-/angeheftete Zelle per `inherit` deckt, Tool-rowClass aber weiter gewinnt. */
:where(.lt.is-sel > .lt-row, .lt.has-pinned > .lt-row, .lt.has-act > .lt-row) { background: var(--sur); }
/* UiListTable-Bulk-Modus mobil: Kit-Suchleiste weicht der Bulk-Leiste. */
html.ui-list-bulk-active .ltb-bar { display: none; }
</style>
