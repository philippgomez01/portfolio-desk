<script setup lang="ts">
definePageMeta({ layout: 'auth' })

const auth = useAuthStore()
const mode = useRuntimeConfig().public.authMode

const email = ref('')
const password = ref('')
const error = ref('')
const loading = ref(false)

async function submit() {
  loading.value = true
  error.value = ''
  try {
    await auth.login(email.value, password.value)
    await navigateTo('/')
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode
    if (status === 401) error.value = 'Email or password is incorrect.'
    else if (status === 429) error.value = 'Too many attempts. Wait a minute and try again.'
    else error.value = 'The server cannot be reached. Try again in a moment.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <UiCard>
    <div class="stack">
      <div>
        <h1>Portfolio Desk</h1>
        <p class="muted">Sign in to continue.</p>
      </div>

      <div v-if="mode === 'entra'" class="stack">
        <p class="muted">This environment uses Microsoft Entra ID.</p>
        <a class="sso" href="/.auth/login/aad?post_login_redirect_uri=/">Sign in with Microsoft</a>
      </div>

      <form v-else class="stack" @submit.prevent="submit">
        <UiField v-model="email" label="Email" type="email" autocomplete="username" required />
        <UiField v-model="password" label="Password" type="password" autocomplete="current-password" required />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <UiButton type="submit" variant="primary" :loading="loading">
          {{ loading ? 'Signing in…' : 'Sign in' }}
        </UiButton>
      </form>
    </div>
  </UiCard>
</template>

<style scoped>
.error {
  color: var(--crit);
  font-size: 0.9rem;
}

.sso {
  display: block;
  padding: 9px 14px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: var(--on-accent);
  font-weight: 550;
  text-align: center;
}
</style>
