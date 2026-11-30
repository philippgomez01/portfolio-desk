// Convenience only: this keeps signed-out users on the login page. The actual
// protection is on the server, where every API route checks the session.
export default defineNuxtRouteMiddleware(async (to) => {
  const auth = useAuthStore()
  if (!auth.loaded) await auth.fetchUser()

  if (to.path !== '/login' && !auth.isLoggedIn) return navigateTo('/login')
  if (to.path === '/login' && auth.isLoggedIn) return navigateTo('/')
  if (to.path === '/audit' && !auth.canSeeAudit) return navigateTo('/')
})
