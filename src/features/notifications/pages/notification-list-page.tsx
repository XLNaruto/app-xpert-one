import { useMemo } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertCircle, Bell, CheckCheck, Eye, ListFilter, MailOpen, Tag } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/empty-state'
import { FilterBar } from '@/components/common/filter-bar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { DataTable, rowNumber } from '@/components/data-table'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn, formatDateTime } from '@/lib/utils'
import { NOTIFICATION_TYPE_OPTIONS, READ_STATE_OPTIONS } from '../constants'
import { notificationTarget, notificationTypeLabel } from '../lib/notification-mappers'
import { useNotificationList } from '../hooks/use-notification-list'
import { NotificationPreferencesPanel } from '../components/notification-preferences-panel'
import type { AppNotification } from '../types'

/**
 * Notifications — the user's own inbox (every notification, paged) and the
 * settings that decide what reaches them. Every signed-in user has one; there
 * is no permission to check.
 */
export function NotificationListPage() {
  const list = useNotificationList()

  const columns = useMemo<ColumnDef<AppNotification>[]>(
    () => [
      {
        id: 'serial',
        header: 'Sr No.',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap text-center text-muted-foreground' },
        cell: ({ row, table }) => (
          <span className="text-sm text-muted-foreground">{rowNumber(row, table)}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="text-xs font-medium uppercase">Actions</span>,
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap' },
        cell: ({ row }) => {
          const n = row.original
          return (
            <div className="flex items-center gap-1">
              {notificationTarget(n) && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Open"
                      onClick={() => list.open(n)}
                    >
                      <Eye className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Open</TooltipContent>
                </Tooltip>
              )}
              {!n.isRead && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Mark as read"
                      onClick={() => list.markRead(n)}
                    >
                      <MailOpen className="size-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Mark as Read</TooltipContent>
                </Tooltip>
              )}
            </div>
          )
        },
      },
      {
        id: 'title',
        header: 'Notification',
        enableSorting: false,
        cell: ({ row }) => {
          const n = row.original
          return (
            <div className="flex max-w-xl items-start gap-2">
              <span
                aria-hidden
                className={cn(
                  'mt-1.5 size-2 shrink-0 rounded-full',
                  n.isRead ? 'bg-transparent' : 'bg-primary',
                )}
              />
              <div className="min-w-0">
                <span
                  className={cn(
                    'block truncate text-foreground',
                    n.isRead ? 'font-normal' : 'font-semibold',
                  )}
                >
                  {n.title}
                </span>
                {n.body && (
                  <span className="block truncate text-xs text-muted-foreground">{n.body}</span>
                )}
              </div>
            </div>
          )
        },
      },
      {
        id: 'type',
        header: 'Type',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <Badge variant="secondary">{notificationTypeLabel(row.original.type)}</Badge>
        ),
      },
      {
        id: 'created_at',
        header: 'Received',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Everything Sent to You in the Panel, and the Settings That Decide What Reaches You."
      />

      <Tabs value={list.tab} onValueChange={list.setTab}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="inbox">
              Inbox
              {list.unreadCount > 0 && (
                <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                  {list.unreadCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          {list.tab === 'inbox' && !list.isError && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <FilterBar
                className="rounded-none border-0 bg-transparent p-0 shadow-none"
                facets={[
                  {
                    key: 'unread_only',
                    label: 'Status',
                    icon: ListFilter,
                    value: list.filters.unreadOnly ? 'true' : '',
                    onChange: (value) => list.setFilter('unreadOnly', value === 'true'),
                    options: READ_STATE_OPTIONS,
                    clearValue: '',
                    searchable: false,
                  },
                  {
                    key: 'type',
                    label: 'Type',
                    icon: Tag,
                    value: list.filters.type,
                    onChange: (value) => list.setFilter('type', value),
                    options: NOTIFICATION_TYPE_OPTIONS,
                    clearValue: '',
                  },
                ]}
                onReset={list.resetFilters}
              />
              {list.unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={list.markAllRead}
                  disabled={list.isMarkingAll}
                >
                  <CheckCheck className="size-4" />
                  Mark All as Read
                </Button>
              )}
            </div>
          )}
        </div>

        <TabsContent value="inbox">
          {list.isError ? (
            <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{getApiErrorMessage(list.error, "Couldn't Load Your Notifications.")}</span>
            </p>
          ) : (
            <DataTable
              columns={columns}
              data={list.rows}
              isLoading={list.isLoading}
              itemName="notifications"
              pageSizeOptions={[10, 25, 50]}
              serverPagination
              limit={list.limit}
              offset={list.offset}
              total={list.total}
              onPaginationChange={list.onPaginationChange}
              emptyState={
                <EmptyState
                  icon={Bell}
                  title={list.hasFilters ? 'No Matching Notifications' : 'No Notifications Yet'}
                  description={
                    list.hasFilters
                      ? 'Try Clearing the Filters.'
                      : "When Something Needs Your Attention, It'll Show Up Here."
                  }
                />
              }
            />
          )}
        </TabsContent>

        <TabsContent value="settings">
          <NotificationPreferencesPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
