import { Bell, BellOff, CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Sheet, SheetHeader } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { getApiErrorMessage } from '@/lib/api-error'
import { useNotificationBell } from '../hooks/use-notification-bell'
import { NotificationItem } from './notification-item'

/** Topbar bell — unread badge plus a right-side drawer of the newest notifications. */
export function NotificationBell() {
  const bell = useNotificationBell()
  const badge = bell.unreadCount > 99 ? '99+' : String(bell.unreadCount)

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            aria-label={
              bell.unreadCount ? `Notifications, ${bell.unreadCount} unread` : 'Notifications'
            }
            aria-expanded={bell.open}
            onClick={bell.toggle}
          >
            <Bell className="size-5" />
            {bell.unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white">
                {badge}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Notifications</TooltipContent>
      </Tooltip>

      <Sheet open={bell.open} onOpenChange={bell.setOpen} className="max-w-sm">
        <SheetHeader
          title="Notifications"
          description={bell.unreadCount > 0 ? `${bell.unreadCount} Unread` : undefined}
          onClose={() => bell.setOpen(false)}
        >
          {bell.unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="mt-2 h-7 px-2 text-xs"
              onClick={bell.markAllRead}
              disabled={bell.isMarkingAll}
            >
              <CheckCheck className="size-3.5" />
              Mark All as Read
            </Button>
          )}
        </SheetHeader>

        <div className="min-h-0 flex-1 divide-y overflow-y-auto">
          {bell.isLoading ? (
            Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="space-y-2 px-4 py-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))
          ) : bell.isError ? (
            <p className="px-4 py-8 text-center text-sm text-destructive">
              {getApiErrorMessage(bell.error, "Couldn't Load Your Notifications.")}
            </p>
          ) : bell.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
              <BellOff className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">You're All Caught Up.</p>
            </div>
          ) : (
            bell.items.map((n) => (
              <NotificationItem key={n.id} notification={n} onSelect={bell.select} />
            ))
          )}
        </div>

        <button
          type="button"
          onClick={bell.viewAll}
          className="cursor-pointer border-t px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-accent"
        >
          View All Notifications
        </button>
      </Sheet>
    </>
  )
}
