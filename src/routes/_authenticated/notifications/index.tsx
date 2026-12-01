import { createFileRoute } from '@tanstack/react-router'
import { NotificationListPage } from '@/features/notifications'

/** Every signed-in user has their own inbox — no permission gate. */
export const Route = createFileRoute('/_authenticated/notifications/')({
  component: NotificationListPage,
})
