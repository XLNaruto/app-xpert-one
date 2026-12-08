import type { EmployeePermissionFormValues } from './schemas'

/**
 * The employee-app master switch. Unticked, the employee sees nothing in the
 * app, whatever else is ticked — so the screen calls it out.
 */
export const EMPLOYEE_APP_SWITCH = 'employee-app:read'

/** The API's cap on `employee_ids` in one save — and on `limit` in one read. */
export const MAX_EMPLOYEES_PER_SAVE = 500

/** Page sizes the picker offers. The endpoint allows up to 500. */
export const EMPLOYEE_PERMISSION_PAGE_SIZES = [25, 50, 100]

/** The page size the picker opens on. */
export const EMPLOYEE_PERMISSION_DEFAULT_PAGE_SIZE = 25

export const EMPTY_EMPLOYEE_PERMISSION_FORM: EmployeePermissionFormValues = {
  permissions: [],
}
