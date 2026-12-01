import { encryptId } from '@/lib/crypto'
import { NOTIFICATION_TYPE_LABELS } from '../constants'
import type {
  NotificationDeviceResponse,
  NotificationPreferencesPayload,
  NotificationPreferencesResponse,
  NotificationResponse,
} from '../schemas'
import type {
  AppNotification,
  NotificationDevice,
  NotificationPreferences,
  NotificationPreferencesUpdate,
  NotificationTarget,
} from '../types'

export function toNotification(raw: NotificationResponse): AppNotification {
  return {
    id: raw.id,
    type: raw.type,
    title: raw.title,
    body: raw.body ?? '',
    referenceType: raw.reference_type ?? null,
    referenceId: raw.reference_id ?? null,
    link: raw.link ?? null,
    data: raw.data ?? {},
    isRead: raw.is_read,
    readAt: raw.read_at ?? null,
    createdAt: raw.created_at,
  }
}

/** Keys of a push's `data` map that are the notification itself, not its `data`. */
const PUSH_OWN_KEYS = new Set([
  'notification_id',
  'type',
  'title',
  'body',
  'reference_type',
  'reference_id',
  'link',
])

/**
 * A push's flat string `data` map → a notification. FCM data values are all
 * strings, and the push doesn't say when it was created, so "now" stands in.
 * Null when the map doesn't name a notification at all.
 */
export function notificationFromPush(
  data: Record<string, string> | undefined,
  fallback: { title?: string; body?: string } = {},
): AppNotification | null {
  const id = Number(data?.notification_id)
  if (!data || !Number.isFinite(id) || id <= 0) return null
  const referenceId = Number(data.reference_id)
  return {
    id,
    type: data.type ?? '',
    title: data.title ?? fallback.title ?? 'Notification',
    body: data.body ?? fallback.body ?? '',
    referenceType: data.reference_type || null,
    referenceId: Number.isFinite(referenceId) && referenceId > 0 ? referenceId : null,
    link: data.link || null,
    data: Object.fromEntries(Object.entries(data).filter(([key]) => !PUSH_OWN_KEYS.has(key))),
    isRead: false,
    readAt: null,
    createdAt: new Date().toISOString(),
  }
}

/** Screens whose detail page takes the record id in `?data=`. */
const DETAIL_SCREENS: Record<string, string> = {
  employee_support_ticket: '/support/employee-ticket/detail',
  support_ticket: '/support/ticket/detail',
}

/**
 * Where clicking a notification goes. The server's `link` is a LIST screen; the
 * exact record needs the encrypted `?data=` token, which only the panel can
 * mint — so where a detail screen exists it's built from the reference here.
 * Leave, office-task approvals, project work and billing have no id-addressed
 * detail screen, so those open their list.
 */
export function notificationTarget(
  n: Pick<AppNotification, 'referenceType' | 'referenceId' | 'link'>,
): NotificationTarget | null {
  const detail = n.referenceType ? DETAIL_SCREENS[n.referenceType] : undefined
  if (detail && n.referenceId) {
    return { to: detail, search: { data: encryptId(n.referenceId) } }
  }
  return n.link ? { to: n.link } : null
}

export function notificationTypeLabel(type: string): string {
  return (
    NOTIFICATION_TYPE_LABELS[type] ??
    type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  )
}

export function toPreferences(raw: NotificationPreferencesResponse): NotificationPreferences {
  return {
    deliveryMode: raw.delivery_mode,
    pausedUntil: raw.paused_until ?? null,
    categories: raw.categories.map((category) => ({
      key: category.key,
      label: category.label,
      types: category.types.map((t) => ({
        type: t.type,
        label: t.label,
        description: t.description ?? '',
        mandatory: t.mandatory,
        // A mandatory type always reaches the bell, whatever came back.
        inApp: t.mandatory ? true : t.in_app,
        push: t.push,
      })),
    })),
  }
}

export function preferencesUpdateToPayload(
  update: NotificationPreferencesUpdate,
): NotificationPreferencesPayload {
  return {
    ...(update.deliveryMode ? { delivery_mode: update.deliveryMode } : {}),
    ...(update.pauseHours != null ? { pause_hours: update.pauseHours } : {}),
    ...(update.types?.length
      ? {
          types: update.types.map((t) => ({ type: t.type, in_app: t.inApp, push: t.push })),
        }
      : {}),
  }
}

/**
 * The screen as it will look once a save lands — for the optimistic update.
 * A pause's end is the server's to stamp, so it's approximated from now.
 */
export function applyPreferencesUpdate(
  prefs: NotificationPreferences,
  update: NotificationPreferencesUpdate,
): NotificationPreferences {
  const changes = new Map(update.types?.map((t) => [t.type, t]))
  return {
    deliveryMode: update.deliveryMode ?? prefs.deliveryMode,
    pausedUntil:
      update.pauseHours == null
        ? prefs.pausedUntil
        : update.pauseHours === 0
          ? null
          : new Date(Date.now() + update.pauseHours * 3_600_000).toISOString(),
    categories: prefs.categories.map((category) => ({
      ...category,
      types: category.types.map((t) => {
        const change = changes.get(t.type)
        return change
          ? { ...t, inApp: change.inApp, push: change.push }
          : t
      }),
    })),
  }
}

/** Whether a pause is still running. */
export function isPaused(pausedUntil: string | null): boolean {
  return Boolean(pausedUntil && new Date(pausedUntil).getTime() > Date.now())
}

export function toDevice(raw: NotificationDeviceResponse, index: number): NotificationDevice {
  return {
    id: String(raw.id ?? index),
    userAgent: raw.user_agent ?? 'Unknown Browser',
    createdAt: raw.created_at ?? null,
    updatedAt: raw.last_seen_at ?? raw.updated_at ?? null,
  }
}

/** A readable "Chrome on Windows" out of a user-agent string. */
export function browserLabel(userAgent: string): string {
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /OPR\//.test(userAgent)
      ? 'Opera'
      : /Firefox\//.test(userAgent)
        ? 'Firefox'
        : /Chrome\//.test(userAgent)
          ? 'Chrome'
          : /Safari\//.test(userAgent)
            ? 'Safari'
            : 'Browser'
  const os = /Windows/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad/.test(userAgent)
        ? 'iOS'
        : /Mac OS X/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : ''
  return os ? `${browser} on ${os}` : browser
}

/** "2 min ago" style age for the bell. */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return 'Just Now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}
