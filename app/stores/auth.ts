import { defineStore } from 'pinia'

export interface AuthUser {
  id: string
  email: string
  name: string
  role: 'ADMIN' | 'ADVISOR' | 'AUDITOR'
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  const loaded = ref(false)

  const isLoggedIn = computed(() => user.value !== null)
  const canSeeAudit = computed(() => user.value?.role === 'ADMIN' || user.value?.role === 'AUDITOR')
  const canWrite = computed(() => user.value !== null && user.value.role !== 'AUDITOR')

  /** Asks the server who we are. The session cookie is HTTP-only, so the client cannot know otherwise. */
  async function fetchUser() {
    try {
      user.value = (await $fetch<{ user: AuthUser | null }>('/api/auth/me')).user
    } catch {
      user.value = null
    }
    loaded.value = true
  }

  async function login(email: string, password: string) {
    const res = await $fetch<{ user: AuthUser }>('/api/auth/login', { method: 'POST', body: { email, password } })
    user.value = res.user
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
  }

  return { user, loaded, isLoggedIn, canSeeAudit, canWrite, fetchUser, login, logout }
})
