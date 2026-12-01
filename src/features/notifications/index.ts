/**
 * Notifications — the signed-in user's own inbox. No permission code: every
 * user has one and reaches only their own.
 *
 *  • `NotificationBell` sits in the topbar.
 *  • `useNotificationCenter` is mounted once in the dashboard layout — socket,
 *    foreground push, push clicks and this browser's push registration.
 *  • `releasePushDevice` must run on logout BEFORE the session is cleared, or
 *    the browser keeps receiving pushes for the user who left.
 */
export { NotificationListPage } from './pages/notification-list-page'
export { NotificationBell } from './components/notification-bell'
export { useNotificationCenter } from './hooks/use-notification-center'
export { useUnreadNotificationCount } from './api/use-notifications'
export { releasePushDevice } from './api/notification-api'
export { notificationTarget } from './lib/notification-mappers'
export type { AppNotification, NotificationPreferences } from './types'
