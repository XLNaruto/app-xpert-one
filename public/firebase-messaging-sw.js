/* Firebase Cloud Messaging background handler.
 *
 * Service workers can't use ESM/env, so the compat SDK is loaded from gstatic
 * (keep the version in sync with the `firebase` package in package.json) and
 * the public web config arrives on this script's URL — `src/lib/push-messaging.ts`
 * registers it as `firebase-messaging-sw.js?firebaseConfig=<json>`.
 */

const PUSH_CLICK_MESSAGE = 'notification:click'
// Our favicon — the fallback when the backend sends no icon. Resolved against
// this worker's own URL so it follows the app's base path.
const ICON = new URL('media/logos/xo-logo.png', self.location.href).href

/* The click handler is registered BEFORE the Firebase scripts load, so it runs
 * ahead of the SDK's own and can take over every click — including pushes the
 * SDK displayed itself (their payload sits under `FCM_MSG`). */
self.addEventListener('notificationclick', (event) => {
  const raw = event.notification.data || {}
  const fcm = raw.FCM_MSG || null
  const data = (fcm && fcm.data) || raw
  event.notification.close()
  event.stopImmediatePropagation()

  const link = data.link || (fcm && fcm.fcmOptions && fcm.fcmOptions.link) || '/'
  const target = new URL(link, self.location.origin)

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // A panel tab is open: focus it and let the app route the click — it can
      // build the encrypted detail link, which this worker can't.
      const panel = windows.find((w) => new URL(w.url).origin === self.location.origin)
      if (panel) {
        panel.postMessage({ type: PUSH_CLICK_MESSAGE, data })
        return panel.focus()
      }
      return self.clients.openWindow(target.href)
    }),
  )
})

importScripts('https://www.gstatic.com/firebasejs/12.15.0/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/12.15.0/firebase-messaging-compat.js')

let config = null
try {
  config = JSON.parse(new URL(self.location.href).searchParams.get('firebaseConfig') || 'null')
} catch {
  config = null
}

if (config && Object.keys(config).length) {
  firebase.initializeApp(config)
  const messaging = firebase.messaging()

  // A push with a `notification` block is shown by the SDK itself; drawing it
  // here too would show it twice. Only data-only pushes are drawn by hand.
  messaging.onBackgroundMessage((payload) => {
    if (payload.notification) return
    const data = payload.data || {}
    self.registration.showNotification(data.title || 'XpertOne', {
      body: data.body || '',
      // The backend's icon wins; without one, fall back to our favicon.
      icon: data.icon || ICON,
      tag: data.notification_id ? `notification-${data.notification_id}` : undefined,
      data,
    })
  })
}
