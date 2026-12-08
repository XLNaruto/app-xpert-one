import { createFileRoute, Outlet } from '@tanstack/react-router'
import { PERMISSIONS, requirePermission } from '@/features/permissions'

/**
 * Employee Permissions — the module's permission gate. Opening it needs
 * `employees:read` (what every read on the screen asks for); Save is gated
 * separately on `employees:update`.
 */
export const Route = createFileRoute('/_authenticated/hr/employee-permission')({
  beforeLoad: ({ context }) =>
    requirePermission(context.queryClient, `${PERMISSIONS.employees}:read`),
  component: Outlet,
})
