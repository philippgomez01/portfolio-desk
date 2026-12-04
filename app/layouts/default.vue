<script setup lang="ts">
const auth = useAuthStore()
const route = useRoute()

const onClients = computed(() => route.path === '/' || route.path.startsWith('/clients'))

async function signOut() {
  await auth.logout()
  await navigateTo('/login')
}
</script>

<template>
  <div class="shell">
    <UiSidebar mobile="sheet" mobile-label="Portfolio Desk">
      <template #top>
        <UiSidebarHeader title="Portfolio Desk" meta="Multi-family office" icon="briefcase" />
      </template>

      <UiSidebarSection label="Desk" />
      <UiSidebarLink to="/" icon="clients" label="Clients" :active="onClients" />
      <UiSidebarLink to="/quality" icon="shield" label="Data quality" :active="route.path === '/quality'" />
      <UiSidebarLink
        v-if="auth.canSeeAudit"
        to="/audit"
        icon="history"
        label="Audit log"
        :active="route.path === '/audit'"
      />

      <template v-if="auth.user" #foot>
        <div class="who">
          <span class="who-name small">{{ auth.user.name }}</span>
          <UiPill size="sm" tone="info">{{ auth.user.role.toLowerCase() }}</UiPill>
        </div>
        <UiSidebarLink icon="logout" label="Sign out" @click="signOut" />
      </template>
    </UiSidebar>

    <main class="main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
/* No top bar in this app: the sidebar spans the full height. */
.shell {
  --topbar-h: 0px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  min-height: 100vh;
}

.main {
  min-width: 0;
}

/* Links are full width plus an inline margin; without this the nav shows a horizontal scrollbar. */
.shell :deep(.ui-sidebar-nav) {
  overflow-x: hidden;
}

.who {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-xs);
  padding: var(--space-xs) var(--space-s);
}

.who-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 720px) {
  .shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto 1fr;
  }
}
</style>
