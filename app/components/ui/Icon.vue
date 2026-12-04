<!-- @kit gruppe="Anzeige / Icons/Logos" zweck="Inline-SVG-Icon aus der Kit-Icon-Sammlung (einzige Icon-Quelle, keine Icon-Fonts)." statt="Social-Logos → UiSocialIcon; Krypto-Logos → UiCryptoLogo" beispiel="<UiIcon name='check' :size='16' />" -->
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    :class="['icon', `icon-${name}`]"
    v-html="markup"
  />
</template>

<script setup lang="ts">
// O(1) icon lookup. This used to be a 146-branch v-else-if chain — Vue
// evaluated the string comparisons SEQUENTIALLY on every render, so an icon
// late in the chain cost ~146 comparisons per render, and the compiled
// template was a ~36 KB ternary mountain in every tool's entry chunk. The
// markup map lives in utils/uiIconPaths.ts (kit-authored constants → safe for
// v-html); add new icons there, add set-synonyms to ALIAS below.
// Relative import so the path resolves both in the kit tree and after the
// vendored-copy sync (app/components/ui → app/utils).
import { computed } from 'vue'
import { ICON_PATHS } from '../../utils/uiIconPaths'

const props = withDefaults(defineProps<{
  name: string
  size?: number | string
  strokeWidth?: number | string
}>(), {
  size: 18,
  strokeWidth: 1.5,
})

// Alias map — keep call-sites stable when an icon set uses synonymous
// names (Feather/Lucide naming variants etc.). Add new aliases here
// instead of hand-rolling another svg entry.
const ALIAS: Record<string, string> = {
  'edit-3': 'pencil',
  'refresh-cw': 'refresh',
  'close': 'x',
  'rotate-ccw': 'rotate-left',
  'bar-chart-2': 'bar-chart',
  'layout': 'dashboard',
  'check_circle': 'check-circle',
  // Material-Icons-Namen (Migration von <span class="material-icons">) —
  // Call-Sites können ihre Material-Namen behalten.
  'add': 'plus',
  'arrow_back': 'arrow-left',
  'arrow_forward': 'arrow-right',
  'auto_fix_high': 'lightning',
  'block': 'ban',
  'build': 'wrench',
  'cancel': 'x-circle',
  'category': 'columns',
  'delete': 'trash',
  'delete_sweep': 'trash',
  'dns': 'server',
  'error': 'alert-circle',
  'error_outline': 'alert-circle',
  'expand_less': 'chevron-up',
  'expand_more': 'chevron-down',
  'gpp_bad': 'shield',
  'group': 'users',
  'hub': 'globe',
  'inventory_2': 'box',
  'lan': 'network',
  'memory': 'cpu',
  'open_in_new': 'external-link',
  'person': 'user',
  'person_add': 'user-plus',
  'play_arrow': 'play',
  'policy': 'clipboard',
  'power_off': 'power',
  'public': 'globe',
  'security': 'shield',
  'sticky_note_2': 'file',
  'sync': 'refresh',
  'terminal': 'code',
  'timeline': 'history',
  'verified': 'check-circle',
  'verified_user': 'shield',
  'vpn_key': 'key',
  'vpn_lock': 'lock',
  'warning': 'alert-triangle',
  'workspaces': 'package',
  'admin_panel_settings': 'shield',
  'chevron_left': 'chevron-left',
  'chevron_right': 'chevron-right',
  // Phosphor-Namen — dasselbe Glyph, anderer Set-Name. Alias statt zweiter
  // fast-identischer Pfad, damit das Set nicht mit Dubletten zuwächst.
  'arrow-square-out': 'external-link',
  'arrows-clockwise': 'refresh',
  'pencil-simple': 'pencil',
  'warning-circle': 'alert-circle',
  'stack': 'layers',
}
const name = computed(() => ALIAS[props.name] ?? props.name)
// Unknown name → empty svg, same behaviour as the old chain's fall-through.
const markup = computed(() => ICON_PATHS[name.value] ?? '')
</script>

<style scoped>
.icon { display: inline-block; vertical-align: middle; flex-shrink: 0; }
</style>
