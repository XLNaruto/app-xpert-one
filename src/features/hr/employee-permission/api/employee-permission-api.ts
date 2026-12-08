import { AxiosError } from 'axios'
import { http } from '@/lib/http'
import { endpoints } from '@/lib/endpoints'
import { ApiError, toApiError } from '@/lib/api-error'
import type { PageParams, Paginated } from '@/lib/pagination'
import type { Permission } from '@/features/permissions'
import { MAX_EMPLOYEES_PER_SAVE } from '../constants'
import {
  catalogResponseSchema,
  designationsResponseSchema,
  employeesResponseSchema,
  saveErrorDetailsSchema,
  saveResponseSchema,
  type SavePayload,
} from '../schemas'
import {
  toCatalog,
  toDesignations,
  toEmployeeQuery,
  toPermissionEmployee,
  toSavePayload,
  toSaveResult,
} from '../lib/employee-permission-mappers'
import type {
  EmployeePermissionCatalog,
  EmployeePermissionSaveInput,
  EmployeePermissionSaveResult,
  PermissionDesignation,
  PermissionEmployee,
  PermissionEmployeeFilters,
} from '../types'

/**
 * Employee Permissions — `/user/employee-permissions/*`.
 *
 * Every employee holds the whole employee-app catalog the plan includes; this
 * API only records what was taken AWAY. Each read scopes itself with an explicit
 * `company_id` (the screen's own picker), never the session's active company.
 */

/** Stop after this many batches so a bad `total` can't spin forever. */
const MAX_PAGES = 20

/** GET /user/employee-permissions/catalog — the checkboxes, cut to the plan. */
export async function fetchEmployeePermissionCatalog(): Promise<EmployeePermissionCatalog> {
  try {
    const raw = await http.get<unknown>(endpoints.EMPLOYEE_PERMISSIONS.CATALOG)
    return toCatalog(catalogResponseSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Load the Employee App Permissions.")
  }
}

/**
 * GET /user/employee-permissions/designations — the designations employees
 * currently working in the department hold (the whole company when no
 * department is given), sorted by name. Unpaged.
 */
export async function fetchPermissionDesignations(
  companyId: number,
  departmentId: number | null,
): Promise<PermissionDesignation[]> {
  try {
    const raw = await http.get<unknown>(endpoints.EMPLOYEE_PERMISSIONS.DESIGNATIONS, {
      params: {
        company_id: companyId,
        ...(departmentId ? { department_id: departmentId } : {}),
      },
    })
    return toDesignations(designationsResponseSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Load Designations.")
  }
}

/**
 * GET /user/employee-permissions/employees — one page of the employees
 * currently working in the company, sorted by name (the endpoint takes no
 * `sort`), each with the set they hold today.
 */
export async function fetchPermissionEmployees(
  filters: PermissionEmployeeFilters,
  params: PageParams,
): Promise<Paginated<PermissionEmployee>> {
  try {
    const raw = await http.get<unknown>(endpoints.EMPLOYEE_PERMISSIONS.EMPLOYEES, {
      params: {
        ...toEmployeeQuery({ ...filters, search: params.search ?? filters.search }),
        limit: Math.min(Math.max(params.limit, 1), MAX_EMPLOYEES_PER_SAVE),
        offset: params.offset,
      },
    })
    const { items, total } = employeesResponseSchema.parse(raw)
    return { items: items.map(toPermissionEmployee), total }
  } catch (error) {
    throw toApiError(error, "Couldn't Load Employees.")
  }
}

/**
 * Every employee matching the filters — "Select all matching". Walks the pages
 * at the endpoint's 500-row cap until `total` is covered.
 */
export async function fetchAllPermissionEmployees(
  filters: PermissionEmployeeFilters,
): Promise<Paginated<PermissionEmployee>> {
  const collected: PermissionEmployee[] = []
  let total = 0

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await fetchPermissionEmployees(filters, {
      limit: MAX_EMPLOYEES_PER_SAVE,
      offset: page * MAX_EMPLOYEES_PER_SAVE,
    })
    total = result.total
    collected.push(...result.items)
    if (result.items.length === 0 || collected.length >= total) break
  }

  return { items: collected, total }
}

/**
 * A refused save, with what the server named in `details`: the codes it
 * would not accept (outside the plan, or missing what they `require`) and the
 * employees no longer working in the company.
 */
export class EmployeePermissionSaveError extends ApiError {
  readonly permissionCodes: Permission[]
  readonly employeeIds: number[]

  constructor(base: ApiError, permissionCodes: Permission[], employeeIds: number[]) {
    super(base.message, base.status, base.code)
    this.name = 'EmployeePermissionSaveError'
    this.permissionCodes = permissionCodes
    this.employeeIds = employeeIds
  }
}

/** Lift `details` off a failed save. Anything unrecognised leaves both lists empty. */
function toSaveError(error: unknown): ApiError {
  const base = toApiError(error, "Couldn't Save Employee Permissions.")
  if (!(error instanceof AxiosError)) return base

  const details = (error.response?.data as { details?: unknown } | undefined)?.details
  const parsed = saveErrorDetailsSchema.safeParse(details)
  if (!parsed.success) return base

  const { permission_codes = [], employee_ids = [] } = parsed.data
  if (!permission_codes.length && !employee_ids.length) return base
  return new EmployeePermissionSaveError(base, permission_codes, employee_ids)
}

/**
 * PUT /user/employee-permissions — every listed employee keeps EXACTLY the
 * ticked set. Earlier removals are replaced, not merged; all or nothing.
 */
export async function saveEmployeePermissions(
  input: EmployeePermissionSaveInput,
): Promise<EmployeePermissionSaveResult> {
  try {
    const raw = await http.put<unknown, SavePayload>(
      endpoints.EMPLOYEE_PERMISSIONS.PUT,
      toSavePayload(input),
    )
    return toSaveResult(saveResponseSchema.parse(raw))
  } catch (error) {
    throw toSaveError(error)
  }
}
