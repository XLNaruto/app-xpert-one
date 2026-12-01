import { useCallback } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useMarkNotificationRead } from '../api/use-notification-mutations'
import { notificationTarget } from '../lib/notification-mappers'
import type { AppNotification } from '../types'

/**
 * What a click on a notification does, wherever it's clicked — the bell, the
 * inbox, a toast or a browser push: mark it read, then open its screen (the
 * exact record where a detail screen exists, else its list).
 */
export function useOpenNotification() {
  const navigate = useNavigate()
  const markRead = useMarkNotificationRead()
  const { mutate } = markRead

  return useCallback(
    (notification: AppNotification) => {
      if (!notification.isRead) mutate(notification)
      const target = notificationTarget(notification)
      if (!target) return
      // The target is data from the server, not a literal route — the router
      // can't type-check it, so it's passed through untyped.
      void navigate({ to: target.to as never, search: target.search as never })
    },
    [mutate, navigate],
  )
}
