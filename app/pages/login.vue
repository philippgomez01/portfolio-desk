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

// Platform sign-in lives outside the app router, so this is a full navigation.
function signInWithEntra() {
  window.location.assign('/.auth/login/aad?post_login_redirect_uri=/')
}
</script>

<template>
  <UiCard pad="lg">
    <div class="stack">
      <UiSectionHeader title="Portfolio Desk" />

      <div v-if="mode === 'entra'" class="stack">
        <p class="small">This environment uses Microsoft Entra ID.</p>
        <UiButton block icon="login" @click="signInWithEntra">Sign in with Microsoft</UiButton>
      </div>

      <form v-else class="stack" @submit.prevent="submit">
        <FormField v-model="email" label="Email" type="email" autocomplete="username" required />
        <FormField v-model="password" label="Password" type="password" autocomplete="current-password" required />
        <UiInlineError :message="error" />
        <UiButton type="submit" block :loading="loading">{{ loading ? 'Signing in…' : 'Sign in' }}</UiButton>
      </form>
    </div>
  </UiCard>
</template>
