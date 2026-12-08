/**
 * Employee Permissions — which employee-app screens each employee keeps.
 * One screen; cross-feature imports come through here.
 */
export { EmployeePermissionListPage } from './pages/employee-permission-list-page'
export {
  useEmployeePermissionCatalog,
  usePermissionEmployees,
} from './api/use-employee-permissions'
export { useSaveEmployeePermissions } from './api/use-employee-permission-mutations'
export type {
  EmployeePermissionCatalog,
  PermissionEmployee,
  PermissionDesignation,
} from './types'
