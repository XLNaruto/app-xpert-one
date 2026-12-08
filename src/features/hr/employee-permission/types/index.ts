import type { Permission, PermissionModule } from '@/features/permissions'

/** The employee-app catalog the checkboxes are drawn from. */
export interface EmployeePermissionCatalog {
  /** Every code the plan includes — the most a save can keep, and "reset to default". */
  permissionCodes: Permission[]
  modules: PermissionModule[]
}

/** A designation held by employees currently working in a department. */
export interface PermissionDesignation {
  id: number
  name: string
  employeeCount: number
}

/** One employee on the picker, with the set they hold today. */
export interface PermissionEmployee {
  id: number
  code: string
  prefix: string
  name: string
  photo: string
  departmentId: number | null
  departmentName: string
  designationId: number | null
  designationName: string
  /** What this employee holds right now. */
  permissions: Permission[]
  /** What was taken away from them. */
  removedPermissions: Permission[]
  /** Something was removed — the row wears a "Custom" badge. */
  isCustomised: boolean
}

/** The picker's narrowing. Both ids are optional — `null` means "any". */
export interface PermissionEmployeeFilters {
  companyId: number
  departmentId: number | null
  designationId: number | null
  search?: string
}

/** What a successful save reports back. */
export interface EmployeePermissionSaveResult {
  employeeIds: number[]
  permissions: Permission[]
  removedPermissions: Permission[]
}

/** `PUT` body, in UI terms. */
export interface EmployeePermissionSaveInput {
  companyId: number
  employeeIds: number[]
  permissions: Permission[]
}

/**
 * How the checkboxes open for a selection:
 * - `none` — nobody is selected, nothing to tick;
 * - `single` / `same` — the selection's own set;
 * - `mixed` — they differ, so the plan default is shown and a note warns that
 *   saving will give all of them one set.
 */
export type PrefillMode = 'none' | 'single' | 'same' | 'mixed'
