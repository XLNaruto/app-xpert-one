import { z } from 'zod'

/** One corner of a fence, as the API stores it (`long`, not `lng`). */
export const geoFencePointSchema = z.object({
  lat: z.number(),
  long: z.number(),
})

/** A fence: an ordered list of corners, or `null` when none is drawn. */
const geoFenceSchema = z.array(geoFencePointSchema).nullish()

/** `GET /user/geo-fence/departments` — the company block, sent once. */
const fenceCompanySchema = z.object({
  id: z.number(),
  name: z.string(),
  geo_fence: geoFenceSchema,
  has_fence: z.boolean(),
})

/** Counts across every tab — `has_fence` doesn't move them. */
const fenceSummarySchema = z.object({
  total_departments: z.number(),
  with_fence: z.number(),
  without_fence: z.number(),
})

/** One department row. */
export const departmentFenceSchema = z.object({
  department_id: z.number(),
  department_name: z.string(),
  department_code: z.string().nullish(),
  branch: z.object({ id: z.number(), name: z.string() }).nullish(),
  geo_fence: geoFenceSchema,
  has_fence: z.boolean(),
  point_count: z.number(),
  employee_count: z.number(),
  geo_fence_enabled_employee_count: z.number(),
  updated_at: z.string().nullish(),
})

export const departmentFencesResponseSchema = z.object({
  company: fenceCompanySchema,
  summary: fenceSummarySchema,
  items: z.array(departmentFenceSchema),
  total: z.number(),
  limit: z.number().optional(),
  offset: z.number().optional(),
})

/**
 * `GET`/`PUT /user/geo-fence` — one fence. `scope` says whether it is the
 * company's or a department's; the rest is optional so a lean answer still parses.
 */
export const geoFenceResponseSchema = z.object({
  scope: z.string().optional(),
  company_id: z.number().optional(),
  department_id: z.number().nullish(),
  geo_fence: geoFenceSchema,
})

export type GeoFencePointResponse = z.infer<typeof geoFencePointSchema>
export type DepartmentFenceResponse = z.infer<typeof departmentFenceSchema>
export type DepartmentFencesResponse = z.infer<typeof departmentFencesResponseSchema>
export type GeoFenceResponse = z.infer<typeof geoFenceResponseSchema>

/**
 * `PUT /user/geo-fence` body. `department_id` null saves the company's fence;
 * `geo_fence` replaces the whole list, and `null` clears it.
 */
export interface GeoFencePayload {
  company_id: number
  department_id: number | null
  geo_fence: GeoFencePointResponse[] | null
}

/**
 * A drawn polygon as the editor saves it — the API's bounds per corner plus the
 * three-corner minimum the editor asks for.
 */
export const geoFenceDraftSchema = z
  .array(
    z.object({
      lat: z.number().min(-90, 'Latitude Must Be Between -90 and 90').max(90, 'Latitude Must Be Between -90 and 90'),
      lng: z
        .number()
        .min(-180, 'Longitude Must Be Between -180 and 180')
        .max(180, 'Longitude Must Be Between -180 and 180'),
    }),
  )
  .min(3, 'Draw at Least 3 Points')
