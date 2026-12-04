<!-- @kit gruppe="Anzeige / Skeleton" zweck="Einzelner Platzhalter-Block (Breite, Höhe, Radius) mit Schimmer." statt="Fertige Karte → UiSkeletonCard; Tabelle → UiSkeletonTable; Warten ohne Form → UiSpinner. Nur für EXAKTE Platzhalter (bekannte Struktur), nie generisch; Erst-Load einer Fläche → UiViewGate" beispiel="<UiSkeleton width='120px' height='16px' radius='8px' />" -->
<template>
  <div
    class="ui-skeleton skeleton"
    :style="{
      width,
      height,
      borderRadius: radius,
      flexShrink: '0',
    }"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
withDefaults(defineProps<{
  width?: string
  height?: string
  radius?: string
}>(), {
  width: '100%',
  height: '14px',
  radius: '6px',
})
</script>
