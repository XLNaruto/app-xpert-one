import { DISPLAY_TIME_ZONE } from '../constants'
import type {
  DepartmentFenceResponse,
  DepartmentFencesResponse,
  GeoFencePointResponse,
} from '../schemas'
import type { DepartmentFence, DepartmentFencePage, FenceTab, GeoPoint } from '../types'

/** API corners → UI corners. An empty list reads as "no fence", same as `null`. */
export function toGeoPoints(
  fence: GeoFencePointResponse[] | null | undefined,
): GeoPoint[] | null {
  if (!fence || fence.length === 0) return null
  return fence.map((p) => ({ lat: p.lat, lng: p.long }))
}

/** UI corners → API corners. An empty draft clears the fence (`null`). */
export function toFencePayload(points: GeoPoint[] | null): GeoFencePointResponse[] | null {
  if (!points || points.length === 0) return null
  return points.map((p) => ({ lat: round(p.lat), long: round(p.lng) }))
}

/** Seven decimals is ~1 cm — more is noise from the map click. */
const round = (n: number) => Math.round(n * 1e7) / 1e7

export function toDepartmentFence(row: DepartmentFenceResponse): DepartmentFence {
  return {
    departmentId: row.department_id,
    departmentName: row.department_name,
    departmentCode: row.department_code ?? null,
    branchId: row.branch?.id ?? null,
    branchName: row.branch?.name ?? null,
    fence: toGeoPoints(row.geo_fence),
    hasFence: row.has_fence,
    pointCount: row.point_count,
    employeeCount: row.employee_count,
    enabledEmployeeCount: row.geo_fence_enabled_employee_count,
    updatedAt: row.updated_at ?? null,
  }
}

export function toDepartmentFencePage(raw: DepartmentFencesResponse): DepartmentFencePage {
  return {
    company: {
      id: raw.company.id,
      name: raw.company.name,
      fence: toGeoPoints(raw.company.geo_fence),
      hasFence: raw.company.has_fence,
    },
    summary: {
      total: raw.summary.total_departments,
      withFence: raw.summary.with_fence,
      withoutFence: raw.summary.without_fence,
    },
    items: raw.items.map(toDepartmentFence),
    total: raw.total,
  }
}

/** Tab → the API's `has_fence` (`null` = leave it off). */
export function tabToHasFence(tab: FenceTab): boolean | null {
  if (tab === 'fenced') return true
  if (tab === 'unfenced') return false
  return null
}

const IST_FORMAT = new Intl.DateTimeFormat('en-IN', {
  timeZone: DISPLAY_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

/** A UTC ISO timestamp as `28-11-2026 04:12 pm` in India time; missing → "—". */
export function formatIstDateTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const parts = Object.fromEntries(IST_FORMAT.formatToParts(date).map((p) => [p.type, p.value]))
  return `${parts.day}-${parts.month}-${parts.year} ${parts.hour}:${parts.minute} ${String(
    parts.dayPeriod ?? '',
  ).toUpperCase()}`.trim()
}

/** Status chip text — "Fenced (4 points)" or "Not Set". */
export function fenceStatusLabel(row: Pick<DepartmentFence, 'hasFence' | 'pointCount'>): string {
  return row.hasFence ? `Fenced (${row.pointCount} Points)` : 'Not Set'
}

/**
 * A department with no boundary still has employees whose switch is ON — they
 * aren't actually being checked against anything of the department's own.
 */
export function hasUnfencedEnabledEmployees(row: DepartmentFence): boolean {
  return !row.hasFence && row.enabledEmployeeCount > 0
}

/** Arithmetic mean of the corners — good enough to place a label inside a site polygon. */
export function fenceCentroid(points: GeoPoint[]): GeoPoint {
  const sum = points.reduce((acc, p) => ({ lat: acc.lat + p.lat, lng: acc.lng + p.lng }), {
    lat: 0,
    lng: 0,
  })
  return { lat: sum.lat / points.length, lng: sum.lng / points.length }
}
