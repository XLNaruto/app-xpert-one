import { useState } from 'react'
import { usePagination } from '@/hooks/use-pagination'
import { EMPTY_NOTIFICATION_FILTERS, NOTIFICATION_PAGE_SIZE } from '../constants'
import { useNotifications } from '../api/use-notifications'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '../api/use-notification-mutations'
import { useOpenNotification } from './use-open-notification'
import type { NotificationFilters } from '../types'

/**
 * The inbox tab: one server page at a time, newest first (the endpoint takes no
 * search or sort), with Unread-only and Type facets applied server-side.
 */
export function useNotificationList() {
  const { params, limit, offset, onPaginationChange } = usePagination(NOTIFICATION_PAGE_SIZE)
  // Which tab is showing — the inbox's filters sit beside the tab switch, so
  // the page needs to know when to draw them.
  const [tab, setTab] = useState<'inbox' | 'settings'>('inbox')
  const [filters, setFilters] = useState<NotificationFilters>(EMPTY_NOTIFICATION_FILTERS)

  const { data, isLoading, isError, error } = useNotifications(params, filters)
  const markRead = useMarkNotificationRead()
  const markAll = useMarkAllNotificationsRead()
  const open = useOpenNotification()

  const setFilter = <K extends keyof NotificationFilters>(key: K, value: NotificationFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    onPaginationChange({ limit, offset: 0 })
  }

  const resetFilters = () => {
    setFilters(EMPTY_NOTIFICATION_FILTERS)
    onPaginationChange({ limit, offset: 0 })
  }

  return {
    tab,
    setTab: (value: string) => setTab(value === 'settings' ? 'settings' : 'inbox'),
    rows: data?.items ?? [],
    total: data?.total ?? 0,
    unreadCount: data?.unreadCount ?? 0,
    isLoading,
    isError,
    error,
    limit,
    offset,
    onPaginationChange,
    filters,
    setFilter,
    resetFilters,
    hasFilters: filters.unreadOnly || Boolean(filters.type),
    open,
    markRead: markRead.mutate,
    markAllRead: () => markAll.mutate(),
    isMarkingAll: markAll.isPending,
  }
}
