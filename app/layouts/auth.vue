<template>
  <div class="wrap">
    <div class="box">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.wrap {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
}

.box {
  width: 100%;
  max-width: 400px;
}
</style>
