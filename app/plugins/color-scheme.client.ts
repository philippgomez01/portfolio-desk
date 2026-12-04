// The component library switches themes on `data-theme`. This app has no theme
// toggle, so it simply follows the operating system setting.
export default defineNuxtPlugin(() => {
  const query = window.matchMedia('(prefers-color-scheme: dark)')
  const apply = () => {
    document.documentElement.dataset.theme = query.matches ? 'dark' : 'light'
  }
  apply()
  query.addEventListener('change', apply)
})
