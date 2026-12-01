import { http } from '@/lib/http'
import { endpoints } from '@/lib/endpoints'
import { toApiError } from '@/lib/api-error'
import type { PageParams } from '@/lib/pagination'
import { currentPushToken, requestPushToken, revokePushToken } from '@/lib/push-messaging'
import {
  notificationDevicesResponseSchema,
  notificationPreferencesResponseSchema,
  notificationsResponseSchema,
  unreadCountResponseSchema,
  type NotificationPreferencesPayload,
} from '../schemas'
import {
  preferencesUpdateToPayload,
  toDevice,
  toNotification,
  toPreferences,
} from '../lib/notification-mappers'
import type {
  NotificationDevice,
  NotificationFilters,
  NotificationPage,
  NotificationPreferences,
  NotificationPreferencesUpdate,
} from '../types'

/**
 * Panel notifications — `/user/notifications`. The caller's own inbox: no
 * permission code, and nobody can reach anyone else's. Newest first, always;
 * the endpoint takes no search or sort.
 */

/** GET /user/notifications — one page, plus the whole inbox's unread count. */
export async function fetchNotifications(
  params: PageParams,
  filters: NotificationFilters,
): Promise<NotificationPage> {
  try {
    const raw = await http.get<unknown>(endpoints.NOTIFICATIONS.LIST, {
      params: {
        limit: params.limit,
        offset: params.offset,
        ...(filters.unreadOnly ? { unread_only: 'true' } : {}),
        ...(filters.type ? { type: filters.type } : {}),
      },
    })
    const parsed = notificationsResponseSchema.parse(raw)
    return {
      items: parsed.items.map(toNotification),
      total: parsed.total,
      unreadCount: parsed.unread_count,
    }
  } catch (error) {
    throw toApiError(error, "Couldn't Load Your Notifications.")
  }
}

/** GET /user/notifications/unread-count — the badge. */
export async function fetchUnreadCount(): Promise<number> {
  try {
    const raw = await http.get<unknown>(endpoints.NOTIFICATIONS.UNREAD_COUNT)
    return unreadCountResponseSchema.parse(raw)
  } catch (error) {
    throw toApiError(error, "Couldn't Load the Unread Count.")
  }
}

/** PATCH /user/notifications/:id/read */
export async function markNotificationRead(id: number): Promise<void> {
  try {
    await http.patch<unknown>(endpoints.NOTIFICATIONS.READ(id))
  } catch (error) {
    throw toApiError(error, "Couldn't Mark the Notification as Read.")
  }
}

/** PATCH /user/notifications/read-all */
export async function markAllNotificationsRead(): Promise<void> {
  try {
    await http.patch<unknown>(endpoints.NOTIFICATIONS.READ_ALL)
  } catch (error) {
    throw toApiError(error, "Couldn't Mark Everything as Read.")
  }
}

/** GET /user/notifications/preferences — only what this user can receive. */
export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const raw = await http.get<unknown>(endpoints.NOTIFICATIONS.PREFERENCES)
    return toPreferences(notificationPreferencesResponseSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Load Your Notification Settings.")
  }
}

/**
 * PUT /user/notifications/preferences — only what changed. Answers the same
 * shape as the GET. 400 on a type this user can't receive, or on switching a
 * mandatory type out of the panel.
 */
export async function updateNotificationPreferences(
  update: NotificationPreferencesUpdate,
): Promise<NotificationPreferences> {
  try {
    const raw = await http.put<unknown, NotificationPreferencesPayload>(
      endpoints.NOTIFICATIONS.PREFERENCES,
      preferencesUpdateToPayload(update),
    )
    return toPreferences(notificationPreferencesResponseSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Save Your Notification Settings.")
  }
}

/** GET /user/notifications/devices — the browsers registered for push. */
export async function fetchNotificationDevices(): Promise<NotificationDevice[]> {
  try {
    const raw = await http.get<unknown>(endpoints.NOTIFICATIONS.DEVICES)
    return notificationDevicesResponseSchema.parse(raw).map(toDevice)
  } catch (error) {
    throw toApiError(error, "Couldn't Load Your Registered Browsers.")
  }
}

/**
 * Get this browser's FCM token (asking permission if not yet answered) and
 * upsert it — POST /user/notifications/devices. Resolves false when push isn't
 * available here, so the caller can move on quietly.
 */
export async function registerPushDevice(): Promise<boolean> {
  const token = await requestPushToken()
  if (!token) return false
  try {
    await http.post<unknown>(endpoints.NOTIFICATIONS.DEVICES, {
      token,
      user_agent: navigator.userAgent,
    })
    return true
  } catch (error) {
    throw toApiError(error, "Couldn't Turn On Browser Notifications.")
  }
}

/**
 * DELETE /user/notifications/devices — on logout, BEFORE the session is cleared
 * (the call needs the token). The FCM token goes in the body since it contains
 * `:`. Never throws: a failed release must not block signing out.
 */
export async function releasePushDevice(): Promise<void> {
  const token = await currentPushToken()
  if (!token) return
  try {
    await http.delete<unknown>(endpoints.NOTIFICATIONS.DEVICES, { data: { token } })
  } catch {
    // Signing out still proceeds; the local token is dropped below regardless.
  }
  await revokePushToken()
}
