<script setup lang="ts">
const auth = useAuthStore()

async function signOut() {
  await auth.logout()
  await navigateTo('/login')
}
</script>

<template>
  <div class="shell">
    <header class="bar">
      <div class="bar-inner">
        <NuxtLink to="/" class="brand">Portfolio Desk</NuxtLink>
        <nav class="nav" aria-label="Main">
          <NuxtLink to="/">Clients</NuxtLink>
          <NuxtLink to="/quality">Data quality</NuxtLink>
          <NuxtLink v-if="auth.canSeeAudit" to="/audit">Audit log</NuxtLink>
        </nav>
        <div v-if="auth.user" class="who">
          <span class="who-name">{{ auth.user.name }}</span>
          <UiPill tone="info">{{ auth.user.role.toLowerCase() }}</UiPill>
          <UiButton variant="ghost" size="sm" @click="signOut">Sign out</UiButton>
        </div>
      </div>
    </header>
    <main class="main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.bar {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}

.bar-inner {
  display: flex;
  align-items: center;
  gap: 24px;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 20px;
  height: 54px;
}

.brand {
  font-weight: 650;
  color: var(--text);
  white-space: nowrap;
}

.nav {
  display: flex;
  gap: 4px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
}

.nav a {
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  color: var(--text-2);
  white-space: nowrap;
}

.nav a:hover {
  background: var(--surface-2);
  text-decoration: none;
}

.nav a.router-link-exact-active {
  color: var(--text);
  background: var(--surface-2);
}

.who {
  display: flex;
  align-items: center;
  gap: 10px;
}

.who-name {
  color: var(--text-2);
  white-space: nowrap;
}

.main {
  max-width: 1180px;
  margin: 0 auto;
  padding: 28px 20px 64px;
}

@media (max-width: 640px) {
  .who-name {
    display: none;
  }

  .bar-inner {
    gap: 12px;
    padding: 0 16px;
  }

  .main {
    padding: 20px 16px 48px;
  }
}
</style>
