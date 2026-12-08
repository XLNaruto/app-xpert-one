import { toPermissionModule, type Permission } from '@/features/permissions'
import type {
  CatalogResponse,
  DesignationsResponse,
  EmployeeResponse,
  SavePayload,
  SaveResponse,
} from '../schemas'
import type {
  EmployeePermissionCatalog,
  EmployeePermissionSaveInput,
  EmployeePermissionSaveResult,
  PermissionDesignation,
  PermissionEmployee,
  PermissionEmployeeFilters,
  PrefillMode,
} from '../types'

/** Pure mappers and derivations for Employee Permissions — no React. */

export function toCatalog(raw: CatalogResponse): EmployeePermissionCatalog {
  return {
    permissionCodes: raw.permissions,
    modules: raw.modules.map(toPermissionModule),
  }
}

export function toDesignations(raw: DesignationsResponse): PermissionDesignation[] {
  return raw.items.map((item) => ({
    id: item.designation_id,
    name: item.designation_name,
    employeeCount: item.employee_count,
  }))
}

export function toPermissionEmployee(raw: EmployeeResponse): PermissionEmployee {
  return {
    id: raw.employee_id,
    code: raw.code ?? '',
    prefix: raw.prefix ?? '',
    name: raw.name,
    photo: raw.photo ?? '',
    departmentId: raw.department_id ?? null,
    departmentName: raw.department_name ?? '',
    designationId: raw.designation_id ?? null,
    designationName: raw.designation_name ?? '',
    permissions: raw.permissions,
    removedPermissions: raw.removed_permissions,
    isCustomised: raw.is_customised,
  }
}

export function toSaveResult(raw: SaveResponse): EmployeePermissionSaveResult {
  return {
    employeeIds: raw.employee_ids,
    permissions: raw.permissions,
    removedPermissions: raw.removed_permissions,
  }
}

export function toSavePayload(input: EmployeePermissionSaveInput): SavePayload {
  return {
    company_id: input.companyId,
    // Duplicates are ignored server-side; dropping them here keeps the count honest.
    employee_ids: [...new Set(input.employeeIds)],
    permissions: input.permissions,
  }
}

/**
 * The query string for the designation / employee reads. `0` / empty means
 * "any" to the API, but the keys are left off instead of relying on that.
 */
export function toEmployeeQuery(filters: PermissionEmployeeFilters) {
  return {
    company_id: filters.companyId,
    ...(filters.departmentId ? { department_id: filters.departmentId } : {}),
    ...(filters.designationId ? { designation_id: filters.designationId } : {}),
    ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
  }
}

/** The employee's display name — prefix and name, whichever exist. */
export function employeeLabel(employee: Pick<PermissionEmployee, 'prefix' | 'name'>): string {
  return [employee.prefix, employee.name].filter(Boolean).join(' ')
}

/** A stable key for a set of codes, order-independent. */
function setKey(codes: readonly Permission[]): string {
  return [...new Set(codes)].sort().join('\0')
}

/**
 * How the checkboxes open for a selection, and with what ticked.
 *
 * - One employee: exactly their `permissions`.
 * - Several with the same set: that set.
 * - Several that differ: the plan default (everything), flagged `mixed` so the
 *   screen can warn that a save gives all of them one set.
 *
 * Codes outside the catalog are dropped: a save can never keep them, and a
 * checkbox can't show them.
 */
export function resolvePrefill(
  selected: readonly PermissionEmployee[],
  catalogCodes: readonly Permission[],
): { mode: PrefillMode; permissions: Permission[] } {
  const inCatalog = new Set(catalogCodes)
  const keep = (codes: readonly Permission[]) =>
    catalogCodes.filter((code) => codes.includes(code) && inCatalog.has(code))

  if (selected.length === 0) return { mode: 'none', permissions: [] }
  if (selected.length === 1) {
    return { mode: 'single', permissions: keep(selected[0].permissions) }
  }

  const first = setKey(selected[0].permissions)
  const allSame = selected.every((employee) => setKey(employee.permissions) === first)
  return allSame
    ? { mode: 'same', permissions: keep(selected[0].permissions) }
    : { mode: 'mixed', permissions: [...catalogCodes] }
}

/** Fold a save's result back onto a row, so the badge and pre-fill are fresh at once. */
export function applySaveResult(
  employee: PermissionEmployee,
  result: EmployeePermissionSaveResult,
): PermissionEmployee {
  return {
    ...employee,
    permissions: result.permissions,
    removedPermissions: result.removedPermissions,
    isCustomised: result.removedPermissions.length > 0,
  }
}
