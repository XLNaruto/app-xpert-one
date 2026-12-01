/** A fence corner as the UI (and Google Maps) reads it. */
export interface GeoPoint {
  lat: number
  lng: number
}

/** Which tab is open — `has_fence` omitted / `true` / `false`. */
export type FenceTab = 'all' | 'fenced' | 'unfenced'

/** The company the list was read for, with its own fence. */
export interface FenceCompany {
  id: number
  name: string
  fence: GeoPoint[] | null
  hasFence: boolean
}

export interface FenceSummary {
  total: number
  withFence: number
  withoutFence: number
}

/** One department row of the list. */
export interface DepartmentFence {
  departmentId: number
  departmentName: string
  departmentCode: string | null
  branchId: number | null
  branchName: string | null
  fence: GeoPoint[] | null
  hasFence: boolean
  pointCount: number
  employeeCount: number
  enabledEmployeeCount: number
  updatedAt: string | null
}

/** One page of the list plus the once-per-response company + summary blocks. */
export interface DepartmentFencePage {
  company: FenceCompany
  summary: FenceSummary
  items: DepartmentFence[]
  total: number
}

/** Filters besides paging/search. */
export interface DepartmentFenceFilters {
  branchId: number | null
  /** `null` = all tabs. */
  hasFence: boolean | null
}

/**
 * What the editor is drawing for: a department, or the company itself when
 * `departmentId` is null.
 */
export interface FenceTarget {
  companyId: number
  departmentId: number | null
  /** Shown in the editor's title. */
  name: string
  /** The fence the row already carries — the editor opens on it. */
  fence: GeoPoint[] | null
}
