/**
 * Registers the service worker (public/sw.js) in production builds only. In development a worker would keep
 * serving old files and hide changes, and Vite's dev server has no fingerprinted assets for it to cache.
 * The worker caches only public static files; see the privacy rule at the top of sw.js.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((error: unknown) => {
      // The app works the same without it; only installability and the offline page are lost.
      console.warn('[pwa] service worker registration failed:', error)
    })
  })
}
