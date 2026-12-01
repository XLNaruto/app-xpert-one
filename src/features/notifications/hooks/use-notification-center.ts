import { useCallback, useEffect, useRef } from 'react'
import { hashKey, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { queryKeys } from '@/lib/query-keys'
import {
  connectRealtime,
  disconnectRealtime,
  onRealtime,
  onRealtimeReconnect,
} from '@/lib/realtime'
import { isPushConfigured, onForegroundPush, onPushClick } from '@/lib/push-messaging'
import { useAuthStore } from '@/stores/auth-store'
import { BELL_PAGE, EMPTY_NOTIFICATION_FILTERS, NOTIFICATION_EVENT } from '../constants'
import { notificationEventSchema } from '../schemas'
import { notificationFromPush, toNotification } from '../lib/notification-mappers'
import { useRegisterPushDevice } from '../api/use-notification-mutations'
import { useOpenNotification } from './use-open-notification'
import type { AppNotification, NotificationPage } from '../types'

const bellKey = queryKeys.notifications.list(BELL_PAGE, {
  unreadOnly: EMPTY_NOTIFICATION_FILTERS.unreadOnly,
  type: EMPTY_NOTIFICATION_FILTERS.type,
})
const bellHash = hashKey(bellKey)

/**
 * Everything that keeps the bell live — mount ONCE, in the dashboard layout.
 *
 *  • Socket: `notification:new` goes to the top of the bell, bumps the badge
 *    and shows a toast. After a drop, the count and lists are re-read (events
 *    sent while it was down are lost); tab focus re-reads the count too (see
 *    `useUnreadNotificationCount`).
 *  • Push: registers this browser after login; a push that lands while the tab
 *    is in the foreground goes through the same path as the socket, deduped by
 *    `notification_id`, so only one toast shows; a background push clicked while
 *    a panel tab is open is routed here.
 */
export function useNotificationCenter() {
  const queryClient = useQueryClient()
  const token = useAuthStore((s) => s.token)
  const userId = useAuthStore((s) => s.user?.id)
  const open = useOpenNotification()
  const registerDevice = useRegisterPushDevice()
  const seen = useRef(new Set<number>())
  const registeredFor = useRef<number | null>(null)

  // `open` is stable, but the handlers below are registered once per
  // connection — read it through a ref so they never hold a stale one.
  const openRef = useRef(open)
  openRef.current = open

  const receive = useCallback(
    (notification: AppNotification) => {
      if (seen.current.has(notification.id)) return
      seen.current.add(notification.id)

      queryClient.setQueryData<number>(queryKeys.notifications.unreadCount(), (count) =>
        count == null ? count : count + 1,
      )
      queryClient.setQueryData<NotificationPage>(bellKey, (page) =>
        !page || page.items.some((n) => n.id === notification.id)
          ? page
          : {
              items: [notification, ...page.items].slice(0, BELL_PAGE.limit),
              total: page.total + 1,
              unreadCount: page.unreadCount + 1,
            },
      )
      // Every other inbox page has shifted by one row — re-read those.
      void queryClient.invalidateQueries({
        queryKey: queryKeys.notifications.lists(),
        predicate: (query) => query.queryHash !== bellHash,
      })

      toast(notification.title, {
        id: `notification-${notification.id}`,
        description: notification.body || undefined,
        duration: 6000,
        action: { label: 'View', onClick: () => openRef.current(notification) },
      })
    },
    [queryClient],
  )

  // Socket — follows the session's access token.
  useEffect(() => {
    if (!token) {
      disconnectRealtime()
      return
    }
    connectRealtime(token)
    const offEvent = onRealtime<unknown>(NOTIFICATION_EVENT, (payload) => {
      const parsed = notificationEventSchema.safeParse(payload)
      if (parsed.success) receive(toNotification(parsed.data.notification))
    })
    const offReconnect = onRealtimeReconnect(() => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.unreadCount() })
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications.lists() })
    })
    return () => {
      offEvent()
      offReconnect()
    }
  }, [token, receive, queryClient])

  // Leaving the shell (sign-out) closes the socket.
  useEffect(() => () => disconnectRealtime(), [])

  // Push — register this browser once per signed-in user, then listen.
  const { mutate: register } = registerDevice
  useEffect(() => {
    if (!isPushConfigured || userId == null || registeredFor.current === userId) return
    registeredFor.current = userId
    register()
  }, [userId, register])

  useEffect(() => {
    if (!isPushConfigured) return
    const offForeground = onForegroundPush((payload) => {
      const notification = notificationFromPush(payload.data, {
        title: payload.notification?.title,
        body: payload.notification?.body,
      })
      if (notification) receive(notification)
    })
    const offClick = onPushClick((data) => {
      const notification = notificationFromPush(data)
      if (notification) openRef.current(notification)
    })
    return () => {
      offForeground()
      offClick()
    }
  }, [receive])
}
