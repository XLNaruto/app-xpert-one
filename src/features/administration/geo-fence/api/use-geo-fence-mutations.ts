import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { saveGeoFence } from './geo-fence-api'
import type { GeoPoint } from '../types'

interface SaveGeoFenceVars {
  companyId: number
  /** `null` saves the company's own fence. */
  departmentId: number | null
  /** The whole polygon, or `null` to clear it. */
  points: GeoPoint[] | null
}

/**
 * PUT /user/geo-fence — save, redraw or clear one fence. Invalidates the whole
 * `geoFence` family: the row, its tab and the summary badges all move.
 */
export function useSaveGeoFence() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ companyId, departmentId, points }: SaveGeoFenceVars) =>
      saveGeoFence(companyId, departmentId, points),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.geoFence.all })
      // The department master carries `geo_fence` on its record too.
      queryClient.invalidateQueries({ queryKey: queryKeys.department.all })
    },
  })
}
