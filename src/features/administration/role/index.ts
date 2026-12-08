/**
 * Roles & Permissions — the module's public surface.
 *
 * Two screens: the role list, and the one create/edit builder behind it. The
 * reads are exported for whatever assigns a role to a user next; cross-feature
 * imports come through here, never through a deep path.
 */
export { RoleListPage } from './pages/role-list-page'
export { RoleCreatePage } from './pages/role-create-page'

export { useRoles, useRole, useAssignablePermissions } from './api/use-roles'
export { useCreateRole, useUpdateRole, useDeleteRole } from './api/use-role-mutations'

export { ROLE_SORT, ROLE_DEFAULT_SORT } from './constants'
export { useRoleSelect } from './hooks/use-role-select'

export type { Role, RoleListRow } from './types'

/**
 * The checkbox-tree engine and its row, shared with Employee Permissions — the
 * employee-app catalog is the same tree shape with the same `requires` closure,
 * so it ticks through exactly the same code.
 */
export { PermissionNodeRow } from './components/permission-node-row'
export {
  buildPermissionIndex,
  countSelectedIn,
  deselectCodes,
  describeCodes,
  lockedCodes,
  missingRequirements,
  nodeState,
  orderCodes,
  selectCodes,
  toggleCode,
  toggleNode,
  EMPTY_PERMISSION_INDEX,
  type NodeState,
  type PermissionIndex,
} from './lib/permission-tree'
