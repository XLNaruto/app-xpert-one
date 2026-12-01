import { http } from '@/lib/http'
import { endpoints } from '@/lib/endpoints'
import { toApiError } from '@/lib/api-error'
import { activeCompanyId } from '@/lib/active-company'
import type { PageParams } from '@/lib/pagination'
import { GEO_FENCE_MAX_LIMIT } from '../constants'
import {
  departmentFencesResponseSchema,
  geoFenceResponseSchema,
  type GeoFencePayload,
} from '../schemas'
import { toDepartmentFencePage, toFencePayload, toGeoPoints } from '../lib/geo-fence-mappers'
import type { DepartmentFenceFilters, DepartmentFencePage, GeoPoint } from '../types'

/**
 * Geo-fence — `/user/geo-fence`.
 *
 * `GET /departments` is the read-only overview: every department of one company
 * with its fence, paged (`limit` 1–100) and always sorted by department name
 * A→Z, so it takes no `sort`. `GET`/`PUT` on the root read and write ONE fence —
 * a department's when `department_id` is set, the company's when it isn't.
 */

/** `null` company → the session's active one (or the "pick a company" error). */
const resolveCompany = (companyId: number | null) =>
  companyId ?? activeCompanyId('Geo-fence')

/** GET /user/geo-fence/departments — one page plus the company + summary blocks. */
export async function fetchDepartmentFences(
  companyId: number | null,
  params: PageParams,
  filters: DepartmentFenceFilters,
): Promise<DepartmentFencePage> {
  try {
    const limit = params.limit > 0 ? Math.min(params.limit, GEO_FENCE_MAX_LIMIT) : GEO_FENCE_MAX_LIMIT
    const raw = await http.get<unknown>(endpoints.GEO_FENCE.DEPARTMENTS, {
      params: {
        company_id: resolveCompany(companyId),
        limit,
        offset: params.offset,
        ...(filters.branchId ? { branch_id: filters.branchId } : {}),
        ...(filters.hasFence !== null ? { has_fence: filters.hasFence } : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
      },
    })
    return toDepartmentFencePage(departmentFencesResponseSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Load Department Geo-fences.")
  }
}

/** GET /user/geo-fence — one fence (`departmentId` null = the company's). */
export async function fetchGeoFence(
  companyId: number,
  departmentId: number | null,
): Promise<GeoPoint[] | null> {
  try {
    const raw = await http.get<unknown>(endpoints.GEO_FENCE.ROOT, {
      params: {
        company_id: companyId,
        ...(departmentId ? { department_id: departmentId } : {}),
      },
    })
    return toGeoPoints(geoFenceResponseSchema.parse(raw).geo_fence)
  } catch (error) {
    throw toApiError(error, "Couldn't Load the Geo-fence.")
  }
}

/**
 * PUT /user/geo-fence — replace one fence with `points` in full, or clear it
 * with `null`. Never a partial update: the API swaps the whole list.
 */
export async function saveGeoFence(
  companyId: number,
  departmentId: number | null,
  points: GeoPoint[] | null,
): Promise<GeoPoint[] | null> {
  try {
    const raw = await http.put<unknown, GeoFencePayload>(endpoints.GEO_FENCE.ROOT, {
      company_id: companyId,
      department_id: departmentId,
      geo_fence: toFencePayload(points),
    })
    return toGeoPoints(geoFenceResponseSchema.parse(raw).geo_fence)
  } catch (error) {
    throw toApiError(error, "Couldn't Save the Geo-fence.")
  }
}
