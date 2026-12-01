import { cn } from '@/lib/utils'
import { timeAgo } from '../lib/notification-mappers'
import type { AppNotification } from '../types'

/** One row of the bell dropdown. */
export function NotificationItem({
  notification,
  onSelect,
}: {
  notification: AppNotification
  onSelect: (notification: AppNotification) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(notification)}
      className={cn(
        'flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-accent',
        !notification.isRead && 'bg-primary/5',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          notification.isRead ? 'bg-transparent' : 'bg-primary',
        )}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block text-sm text-foreground',
            notification.isRead ? 'font-normal' : 'font-semibold',
          )}
        >
          {notification.title}
        </span>
        {notification.body && (
          <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
            {notification.body}
          </span>
        )}
        <span className="mt-1 block text-[11px] text-muted-foreground">
          {timeAgo(notification.createdAt)}
        </span>
      </span>
      {!notification.isRead && <span className="sr-only">Unread</span>}
    </button>
  )
}
