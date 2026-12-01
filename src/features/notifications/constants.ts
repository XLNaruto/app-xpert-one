import type { PageParams } from '@/lib/pagination'
import type { DeliveryMode, NotificationFilters } from './types'

/** The socket event carrying one new notification to its user. */
export const NOTIFICATION_EVENT = 'notification:new'

/** The bell dropdown's page — newest first, a short glance. */
export const BELL_PAGE: PageParams = { limit: 10, offset: 0 }

/** Rows per page on the Notifications screen. */
export const NOTIFICATION_PAGE_SIZE = 10

export const EMPTY_NOTIFICATION_FILTERS: NotificationFilters = { unreadOnly: false, type: '' }

export const DELIVERY_MODE_OPTIONS: { value: DeliveryMode; label: string; description: string }[] = [
  {
    value: 'system_and_panel',
    label: 'System + Panel',
    description: 'In the Bell Here, and as a Browser Notification When the Panel Is Closed.',
  },
  {
    value: 'panel_only',
    label: 'Panel Only',
    description: 'Only in the Bell — No Browser Notifications.',
  },
  {
    value: 'off',
    label: 'Off',
    description: 'Nothing Is Delivered. Mandatory Alerts Still Reach the Bell.',
  },
]

/** `pause_hours` values the API accepts (0 resumes). */
export const PAUSE_OPTIONS = [
  { hours: 1, label: '1 Hour' },
  { hours: 8, label: '8 Hours' },
  { hours: 24, label: '24 Hours' },
] as const

/** Every type the API sends — the inbox's Type filter and a fallback label. */
export const NOTIFICATION_TYPE_LABELS: Record<string, string> = {
  leave_request_submitted: 'Leave Request Submitted',
  employee_ticket_raised: 'Employee Ticket Raised',
  employee_ticket_replied: 'Employee Ticket Reopened',
  employee_ticket_assigned: 'Employee Ticket Assigned',
  platform_ticket_assigned: 'Support Ticket Assigned',
  platform_ticket_status_changed: 'Support Ticket Status Changed',
  platform_ticket_resolved: 'Support Ticket Resolved',
  office_task_approval_requested: 'Task Approval Requested',
  office_task_progress_updated: 'Task Progress Updated',
  office_task_completed: 'Task Completed',
  billing_payment_failed: 'Payment Failed',
  billing_subscription_renewed: 'Payment Received',
  billing_plan_change_approved: 'Plan Change Approved',
  billing_plan_change_rejected: 'Plan Change Rejected',
}

export const NOTIFICATION_TYPE_OPTIONS = [
  { label: 'All Types', value: '' },
  ...Object.entries(NOTIFICATION_TYPE_LABELS).map(([value, label]) => ({ label, value })),
]

export const READ_STATE_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Unread Only', value: 'true' },
]
