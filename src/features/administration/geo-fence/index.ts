/**
 * Administration → Geo-fence — the module's public surface.
 *
 * One screen: every department of the active company with its fence, plus the
 * company's own fence, with a map editor to draw / edit / clear one at a time.
 */
export { GeoFenceListPage } from './pages/geo-fence-list-page'

export { useDepartmentFences } from './api/use-department-fences'
export { useGeoFence } from './api/use-geo-fence'
export { useSaveGeoFence } from './api/use-geo-fence-mutations'

export type {
  DepartmentFence,
  DepartmentFencePage,
  FenceCompany,
  FenceSummary,
  GeoPoint,
} from './types'
