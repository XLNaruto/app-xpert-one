import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  deleteToken,
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
  type Messaging,
} from 'firebase/messaging'
import { env } from '@/config/env'
import { asset } from './asset'

/**
 * Browser push (FCM web push) — the only place the Firebase SDK is touched.
 *
 * The service worker (`public/firebase-messaging-sw.js`) can't read Vite env, so
 * the web config travels to it on the registration URL's query string; it shows
 * background pushes and routes their clicks.
 *
 * Everything here fails soft: an unsupported browser, a denied permission or an
 * environment with no Firebase config just means "no push" — the bell and the
 * socket carry on regardless.
 */

const SW_SCOPE = '/firebase-cloud-messaging-push-scope'

/** Whether this build carries a Firebase web config and VAPID key. */
export const isPushConfigured = Boolean(env.VITE_FIREBASE_CONFIG && env.VITE_FIREBASE_VAPID_KEY)

let messagingPromise: Promise<Messaging | null> | null = null

function firebaseApp(): FirebaseApp {
  return getApps().length ? getApp() : initializeApp(env.VITE_FIREBASE_CONFIG!)
}

function messaging(): Promise<Messaging | null> {
  if (!isPushConfigured || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null)
  }
  messagingPromise ??= isSupported()
    .then((ok) => (ok ? getMessaging(firebaseApp()) : null))
    .catch(() => null)
  return messagingPromise
}

async function workerRegistration(): Promise<ServiceWorkerRegistration> {
  const config = encodeURIComponent(JSON.stringify(env.VITE_FIREBASE_CONFIG))
  return navigator.serviceWorker.register(
    `${asset('firebase-messaging-sw.js')}?firebaseConfig=${config}`,
    { scope: SW_SCOPE },
  )
}

/**
 * Ask for permission (only if the user hasn't answered yet) and return this
 * browser's FCM token, or null when push isn't available here.
 */
export async function requestPushToken(): Promise<string | null> {
  const m = await messaging()
  if (!m || typeof Notification === 'undefined') return null
  try {
    const permission =
      Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission
    if (permission !== 'granted') return null
    return await getToken(m, {
      vapidKey: env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: await workerRegistration(),
    })
  } catch {
    return null
  }
}

/**
 * The token this browser is registered under, WITHOUT prompting — for logout,
 * which must tell the server which browser to stop pushing to.
 */
export async function currentPushToken(): Promise<string | null> {
  const m = await messaging()
  if (!m || typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return null
  }
  try {
    return await getToken(m, {
      vapidKey: env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: await workerRegistration(),
    })
  } catch {
    return null
  }
}

/** Drop the local FCM token too, so this browser stops receiving entirely. */
export async function revokePushToken(): Promise<void> {
  const m = await messaging()
  if (!m) return
  try {
    await deleteToken(m)
  } catch {
    // Best effort — the server-side delete is what actually stops the pushes.
  }
}

/** A push that arrived while the tab is in the foreground. Returns the unsubscribe. */
export function onForegroundPush(handler: (payload: MessagePayload) => void): () => void {
  let unsubscribe: (() => void) | null = null
  let cancelled = false
  void messaging().then((m) => {
    if (!m || cancelled) return
    unsubscribe = onMessage(m, handler)
  })
  return () => {
    cancelled = true
    unsubscribe?.()
  }
}

/** Data the service worker posts to an open tab when its push is clicked. */
export const PUSH_CLICK_MESSAGE = 'notification:click'

/**
 * A background push the user clicked while a panel tab was open — the worker
 * focuses that tab and hands it the push's `data` map to route.
 */
export function onPushClick(handler: (data: Record<string, string>) => void): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => {}
  const listener = (event: MessageEvent) => {
    const msg = event.data as { type?: string; data?: Record<string, string> } | null
    if (msg?.type === PUSH_CLICK_MESSAGE && msg.data) handler(msg.data)
  }
  navigator.serviceWorker.addEventListener('message', listener)
  return () => navigator.serviceWorker.removeEventListener('message', listener)
}
