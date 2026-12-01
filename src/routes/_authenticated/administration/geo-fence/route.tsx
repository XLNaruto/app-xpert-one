import { createFileRoute, Outlet } from '@tanstack/react-router'
import { PERMISSIONS, requirePermission } from '@/features/permissions'

/**
 * Geo-fence — permission gate for the module's one route. Gated on
 * `geo-fence:read` (not the bare resource), the code the list endpoint itself
 * asks for, so a typed URL can't reach a screen whose every read would be 403.
 */
export const Route = createFileRoute('/_authenticated/administration/geo-fence')({
  beforeLoad: ({ context }) =>
    requirePermission(context.queryClient, `${PERMISSIONS.geoFence}:read`),
  component: Outlet,
})
