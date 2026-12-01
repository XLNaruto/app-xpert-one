import type { Paginated } from '@/lib/pagination'

/** One inbox entry — the list item, the socket payload and the push are all this. */
export interface AppNotification {
  id: number
  type: string
  title: string
  body: string
  /** What the notification is about — drives the detail screen a click opens. */
  referenceType: string | null
  referenceId: number | null
  /** The panel LIST screen it belongs to (the server can't build `?data=` links). */
  link: string | null
  data: Record<string, unknown>
  isRead: boolean
  readAt: string | null
  createdAt: string
}

/** A page of the inbox, plus the whole inbox's unread count (whatever the filter). */
export interface NotificationPage extends Paginated<AppNotification> {
  unreadCount: number
}

/** Server-side facets of the inbox. */
export interface NotificationFilters {
  unreadOnly: boolean
  /** A notification `type`, or '' for all. */
  type: string
}

export type DeliveryMode = 'system_and_panel' | 'panel_only' | 'off'

export interface NotificationTypePreference {
  type: string
  label: string
  description: string
  /** Always reaches the bell — In panel is drawn on and locked. */
  mandatory: boolean
  inApp: boolean
  push: boolean
}

export interface NotificationCategory {
  key: string
  label: string
  types: NotificationTypePreference[]
}

export interface NotificationPreferences {
  deliveryMode: DeliveryMode
  pausedUntil: string | null
  /** Only what THIS user can receive — draw exactly what came back. */
  categories: NotificationCategory[]
}

/** A save — every key optional, only what changed is sent. */
export interface NotificationPreferencesUpdate {
  deliveryMode?: DeliveryMode
  /** 1, 8 or 24 pauses everything from now; 0 resumes. */
  pauseHours?: number
  /** The API requires BOTH flags on every entry, even when only one changed. */
  types?: { type: string; inApp: boolean; push: boolean }[]
}

/** A browser registered for push. */
export interface NotificationDevice {
  id: string
  userAgent: string
  createdAt: string | null
  updatedAt: string | null
}

/** Where a notification click goes: a route, and its encrypted `?data=` when it's a detail screen. */
export interface NotificationTarget {
  to: string
  search?: { data: string }
}
