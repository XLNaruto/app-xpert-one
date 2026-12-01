import { z } from 'zod'

/** `GET /user/notifications` item — also the socket's `notification` and a push's source. */
export const notificationResponseSchema = z.object({
  id: z.coerce.number(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullish(),
  reference_type: z.string().nullish(),
  reference_id: z.coerce.number().nullish(),
  link: z.string().nullish(),
  data: z.record(z.string(), z.unknown()).nullish(),
  is_read: z.boolean().default(false),
  read_at: z.string().nullish(),
  created_at: z.string(),
})
export type NotificationResponse = z.infer<typeof notificationResponseSchema>

export const notificationsResponseSchema = z.object({
  items: z.array(notificationResponseSchema),
  total: z.number(),
  unread_count: z.number().default(0),
})

/** The badge read — tolerant of `{ unread_count }`, `{ count }` or a bare number. */
export const unreadCountResponseSchema = z.union([
  z.number(),
  z.object({ unread_count: z.number() }).transform((r) => r.unread_count),
  z.object({ count: z.number() }).transform((r) => r.count),
])

/** The socket event body. */
export const notificationEventSchema = z.object({
  type: z.literal('notification:new').optional(),
  notification: notificationResponseSchema,
})

export const deliveryModeSchema = z.enum(['system_and_panel', 'panel_only', 'off'])

export const notificationPreferencesResponseSchema = z.object({
  delivery_mode: deliveryModeSchema,
  paused_until: z.string().nullish(),
  categories: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      types: z.array(
        z.object({
          type: z.string(),
          label: z.string(),
          description: z.string().nullish(),
          mandatory: z.boolean().default(false),
          in_app: z.boolean(),
          push: z.boolean(),
        }),
      ),
    }),
  ),
})
export type NotificationPreferencesResponse = z.infer<typeof notificationPreferencesResponseSchema>

/** `PUT /user/notifications/preferences` body. */
export interface NotificationPreferencesPayload {
  delivery_mode?: z.infer<typeof deliveryModeSchema>
  pause_hours?: number
  types?: { type: string; in_app: boolean; push: boolean }[]
}

/** `GET /user/notifications/devices` — shape kept loose; only the display fields are read. */
const deviceSchema = z.looseObject({
  id: z.union([z.number(), z.string()]).nullish(),
  user_agent: z.string().nullish(),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  last_seen_at: z.string().nullish(),
})
export const notificationDevicesResponseSchema = z.union([
  z.array(deviceSchema),
  z.object({ items: z.array(deviceSchema) }).transform((r) => r.items),
])
export type NotificationDeviceResponse = z.infer<typeof deviceSchema>
