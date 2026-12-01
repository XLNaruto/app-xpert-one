import { useState } from 'react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-error'
import { isPushConfigured } from '@/lib/push-messaging'
import { useNotificationDevices, useNotificationPreferences } from '../api/use-notifications'
import {
  useRegisterPushDevice,
  useUpdateNotificationPreferences,
} from '../api/use-notification-mutations'
import { isPaused } from '../lib/notification-mappers'
import type { DeliveryMode, NotificationPreferencesUpdate, NotificationTypePreference } from '../types'

/**
 * The Notifications settings tab. Each control saves on its own — only what
 * changed is sent — and the screen updates at once, rolling back with a toast
 * if the server refuses (a 400 on a type this user can't receive, say).
 */
export function useNotificationPreferencesForm() {
  const query = useNotificationPreferences()
  const devices = useNotificationDevices()
  const update = useUpdateNotificationPreferences()
  const register = useRegisterPushDevice()
  const [browserPermission, setBrowserPermission] = useState(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission,
  )

  const save = (change: NotificationPreferencesUpdate) =>
    update.mutate(change, {
      onError: (error) =>
        toast.error(getApiErrorMessage(error, "Couldn't Save Your Notification Settings.")),
    })

  const prefs = query.data
  const deliveryMode = prefs?.deliveryMode ?? 'system_and_panel'

  return {
    prefs,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isSaving: update.isPending,
    deliveryMode,
    paused: isPaused(prefs?.pausedUntil ?? null),
    pausedUntil: prefs?.pausedUntil ?? null,
    /** Push switches have no effect unless delivery is System + Panel. */
    pushInactive: deliveryMode !== 'system_and_panel',

    setDeliveryMode: (mode: DeliveryMode) => {
      if (mode !== deliveryMode) save({ deliveryMode: mode })
    },
    pause: (hours: number) => save({ pauseHours: hours }),
    resume: () => save({ pauseHours: 0 }),
    setInApp: (t: NotificationTypePreference, inApp: boolean) => {
      if (t.mandatory && !inApp) return
      save({ types: [{ type: t.type, inApp, push: t.push }] })
    },
    setPush: (t: NotificationTypePreference, push: boolean) =>
      save({ types: [{ type: t.type, inApp: t.mandatory || t.inApp, push }] }),

    // This browser
    pushConfigured: isPushConfigured,
    browserPermission,
    devices: devices.data ?? [],
    devicesLoading: devices.isLoading,
    enableBrowserPush: () =>
      register.mutate(undefined, {
        onSettled: () => {
          if (typeof Notification !== 'undefined') setBrowserPermission(Notification.permission)
        },
        onSuccess: (registered) => {
          if (registered) toast.success('Browser Notifications Are On for This Browser.')
        },
        onError: (error) =>
          toast.error(getApiErrorMessage(error, "Couldn't Turn On Browser Notifications.")),
      }),
    isEnablingPush: register.isPending,
  }
}
