import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { applyPreferencesUpdate } from '../lib/notification-mappers'
import {
  markAllNotificationsRead,
  markNotificationRead,
  registerPushDevice,
  updateNotificationPreferences,
} from './notification-api'
import type {
  AppNotification,
  NotificationPage,
  NotificationPreferences,
  NotificationPreferencesUpdate,
} from '../types'

/** Rewrite every cached inbox page in place. */
function patchPages(
  queryClient: QueryClient,
  patch: (page: NotificationPage) => NotificationPage,
) {
  queryClient.setQueriesData<NotificationPage>(
    { queryKey: queryKeys.notifications.lists() },
    (page) => (page ? patch(page) : page),
  )
}

function refreshInbox(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.lists() })
  void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount() })
}

/**
 * PATCH /user/notifications/:id/read — on click. Optimistic: the row and the
 * badge change at once, then everything re-reads to settle.
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (notification: AppNotification) => markNotificationRead(notification.id),
    onMutate: (notification) => {
      if (notification.isRead) return
      const readAt = new Date().toISOString()
      patchPages(queryClient, (page) => ({
        ...page,
        unreadCount: Math.max(0, page.unreadCount - 1),
        items: page.items.map((n) =>
          n.id === notification.id ? { ...n, isRead: true, readAt } : n,
        ),
      }))
      queryClient.setQueryData<number>(queryKeys.notifications.unreadCount(), (count) =>
        count == null ? count : Math.max(0, count - 1),
      )
    },
    onSettled: () => refreshInbox(queryClient),
  })
}

/** PATCH /user/notifications/read-all */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: () => {
      const readAt = new Date().toISOString()
      patchPages(queryClient, (page) => ({
        ...page,
        unreadCount: 0,
        items: page.items.map((n) => (n.isRead ? n : { ...n, isRead: true, readAt })),
      }))
      queryClient.setQueryData<number>(queryKeys.notifications.unreadCount(), 0)
    },
    onSettled: () => refreshInbox(queryClient),
  })
}

/**
 * PUT /user/notifications/preferences — saves one change at a time, applied
 * optimistically and rolled back if the server refuses it.
 */
export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient()
  const key = queryKeys.notifications.preferences()

  return useMutation({
    mutationFn: (update: NotificationPreferencesUpdate) => updateNotificationPreferences(update),
    onMutate: async (update) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<NotificationPreferences>(key)
      if (previous) queryClient.setQueryData(key, applyPreferencesUpdate(previous, update))
      return { previous }
    },
    onError: (_error, _update, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
    },
    onSuccess: (prefs) => queryClient.setQueryData(key, prefs),
  })
}

/** POST /user/notifications/devices — register this browser for push (upsert). */
export function useRegisterPushDevice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: registerPushDevice,
    onSuccess: (registered) => {
      if (registered) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.devices() })
      }
    },
  })
}
