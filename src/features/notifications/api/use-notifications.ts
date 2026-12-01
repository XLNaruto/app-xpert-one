import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import type { PageParams } from '@/lib/pagination'
import { BELL_PAGE, EMPTY_NOTIFICATION_FILTERS } from '../constants'
import {
  fetchNotificationDevices,
  fetchNotificationPreferences,
  fetchNotifications,
  fetchUnreadCount,
} from './notification-api'
import type { NotificationFilters } from '../types'

/** GET /user/notifications — one page of the inbox; filters travel in the key. */
export function useNotifications(
  params: PageParams,
  filters: NotificationFilters = EMPTY_NOTIFICATION_FILTERS,
  options: { enabled?: boolean } = {},
) {
  const scope = { unreadOnly: filters.unreadOnly, type: filters.type }
  return useQuery({
    queryKey: queryKeys.notifications.list(params, scope),
    queryFn: () => fetchNotifications(params, filters),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}

/** The bell dropdown's first page — the same key shape the socket writes into. */
export function useBellNotifications(enabled: boolean) {
  return useNotifications(BELL_PAGE, EMPTY_NOTIFICATION_FILTERS, { enabled })
}

/**
 * GET /user/notifications/unread-count — the badge. Re-read whenever the tab
 * regains focus or the network returns, since socket events sent meanwhile are
 * lost.
 */
export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: queryKeys.notifications.unreadCount(),
    queryFn: fetchUnreadCount,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  })
}

/** GET /user/notifications/preferences */
export function useNotificationPreferences() {
  return useQuery({
    queryKey: queryKeys.notifications.preferences(),
    queryFn: fetchNotificationPreferences,
  })
}

/** GET /user/notifications/devices */
export function useNotificationDevices() {
  return useQuery({
    queryKey: queryKeys.notifications.devices(),
    queryFn: fetchNotificationDevices,
  })
}
