import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import type { PageParams } from '@/lib/pagination'
import { fetchDepartmentFences } from './geo-fence-api'
import type { DepartmentFenceFilters } from '../types'

/**
 * GET /user/geo-fence/departments — one page of the company's departments with
 * their fences, plus the company fence and the tab-independent summary.
 */
export function useDepartmentFences(
  companyId: number | null,
  params: PageParams,
  filters: DepartmentFenceFilters,
) {
  return useQuery({
    queryKey: queryKeys.geoFence.departments(companyId, params, filters),
    queryFn: () => fetchDepartmentFences(companyId, params, filters),
    // Keep the page (and the summary cards) on screen while the next one loads.
    placeholderData: keepPreviousData,
  })
}
