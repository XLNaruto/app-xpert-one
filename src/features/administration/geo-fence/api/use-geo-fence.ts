import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { fetchGeoFence } from './geo-fence-api'

/**
 * GET /user/geo-fence — one fence, read fresh when the editor opens so it never
 * draws on top of a stale row. `departmentId` null reads the company's fence.
 */
export function useGeoFence(
  companyId: number | null,
  departmentId: number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.geoFence.detail(companyId, departmentId),
    queryFn: () => fetchGeoFence(companyId as number, departmentId),
    enabled: enabled && companyId !== null,
    staleTime: 0,
  })
}
