import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useBellNotifications, useUnreadNotificationCount } from '../api/use-notifications'
import { useMarkAllNotificationsRead } from '../api/use-notification-mutations'
import { useOpenNotification } from './use-open-notification'
import type { AppNotification } from '../types'

/** The topbar bell: badge, drawer open state, its first page, and its actions. */
export function useNotificationBell() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const { data: unreadCount = 0 } = useUnreadNotificationCount()
  // The page is read only once the drawer has been opened.
  const list = useBellNotifications(open)
  const markAll = useMarkAllNotificationsRead()
  const openNotification = useOpenNotification()

  const select = (notification: AppNotification) => {
    setOpen(false)
    openNotification(notification)
  }

  const viewAll = () => {
    setOpen(false)
    void navigate({ to: '/notifications' })
  }

  return {
    open,
    toggle: () => setOpen((o) => !o),
    // The drawer closes itself on Escape and an overlay click.
    setOpen,
    unreadCount,
    items: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    isLoading: list.isLoading,
    isError: list.isError,
    error: list.error,
    select,
    viewAll,
    markAllRead: () => markAll.mutate(),
    isMarkingAll: markAll.isPending,
  }
}
