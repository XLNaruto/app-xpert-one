import { z } from 'zod'
import { permissionModuleSchema } from '@/features/permissions'

/**
 * Employee Permissions — response schemas for `/user/employee-permissions/*`
 * and the one form on the screen.
 *
 * Parsed leniently like the rest of the permission payloads: display-only
 * fields default rather than throw, so a missing `photo` can never take the
 * whole picker down with it.
 */

/** `GET /user/employee-permissions/catalog` — the employee-app tree, cut to the plan. */
export const catalogResponseSchema = z.object({
  /** Every code the plan includes — the most a save can keep. */
  permissions: z.array(z.string()).default([]),
  modules: z.array(permissionModuleSchema).default([]),
})

/** `GET /user/employee-permissions/designations` — designations held in a department. */
export const designationsResponseSchema = z.object({
  items: z
    .array(
      z.object({
        designation_id: z.number(),
        designation_name: z.string().default(''),
        employee_count: z.number().default(0),
      }),
    )
    .default([]),
})

const employeeResponseSchema = z.object({
  employee_id: z.number(),
  code: z.string().nullish(),
  prefix: z.string().nullish(),
  name: z.string().default(''),
  photo: z.string().nullish(),
  department_id: z.number().nullish(),
  department_name: z.string().nullish(),
  designation_id: z.number().nullish(),
  designation_name: z.string().nullish(),
  /** What this employee holds RIGHT NOW. */
  permissions: z.array(z.string()).default([]),
  /** What was taken away — empty means they follow the full plan. */
  removed_permissions: z.array(z.string()).default([]),
  is_customised: z.boolean().default(false),
})

/** `GET /user/employee-permissions/employees` — one page of the picker. */
export const employeesResponseSchema = z.object({
  items: z.array(employeeResponseSchema).default([]),
  total: z.number().default(0),
})

/** `PUT /user/employee-permissions` — what every listed employee now holds. */
export const saveResponseSchema = z.object({
  employee_ids: z.array(z.number()).default([]),
  permissions: z.array(z.string()).default([]),
  removed_permissions: z.array(z.string()).default([]),
})

/**
 * The `details` of a 400 on save — which codes or employees the server refused.
 * Either list may be absent; anything else in `details` is ignored.
 */
export const saveErrorDetailsSchema = z
  .object({
    permission_codes: z.array(z.string()).optional(),
    employee_ids: z.array(z.number()).optional(),
  })
  .passthrough()

export type CatalogResponse = z.infer<typeof catalogResponseSchema>
export type DesignationsResponse = z.infer<typeof designationsResponseSchema>
export type EmployeeResponse = z.infer<typeof employeeResponseSchema>
export type EmployeesResponse = z.infer<typeof employeesResponseSchema>
export type SaveResponse = z.infer<typeof saveResponseSchema>

/** `PUT /user/employee-permissions` — the body. */
export interface SavePayload {
  company_id: number
  employee_ids: number[]
  permissions: string[]
}

/**
 * The form: the ticked set and nothing else. Who it applies to is the
 * selection, and which company is the picker — neither is something to edit.
 * An empty list is valid: it removes everything.
 */
export const employeePermissionSchema = z.object({
  permissions: z.array(z.string()),
})

export type EmployeePermissionFormValues = z.infer<typeof employeePermissionSchema>
