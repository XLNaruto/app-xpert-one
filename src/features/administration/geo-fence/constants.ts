/**
 * Administration → Geo-fence — fixed values for the department-wise screen.
 */

/** Rows per page the screen opens on — the endpoint's own default. */
export const GEO_FENCE_PAGE_SIZE = 20

/** The endpoint caps `limit` at 100. */
export const GEO_FENCE_MAX_LIMIT = 100

/** Page sizes the footer offers — all within the endpoint's cap. */
export const GEO_FENCE_PAGE_SIZE_OPTIONS = [10, 20, 50, 100]

/** A polygon needs at least three corners before the editor lets it be saved. */
export const MIN_FENCE_POINTS = 3

/** Timestamps arrive in UTC and are shown in India time. */
export const DISPLAY_TIME_ZONE = 'Asia/Kolkata'

/**
 * The three tabs. Each maps to the API's `has_fence`: `all` sends nothing,
 * `fenced` sends `true`, `unfenced` sends `false`.
 */
export const FENCE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'fenced', label: 'Fenced' },
  { value: 'unfenced', label: 'Not Fenced' },
] as const

/** Default map center when nothing is drawn yet (Gujarat region). */
export const DEFAULT_MAP_CENTER = { lat: 22.3, lng: 70.8 }

/**
 * Stroke/fill colours for department polygons on the overview map — cycled by
 * row, so neighbouring sites are told apart.
 */
export const FENCE_COLORS = [
  '#2563eb',
  '#16a34a',
  '#d97706',
  '#9333ea',
  '#dc2626',
  '#0891b2',
  '#db2777',
  '#65a30d',
]

/** The company's own fence — drawn underneath as a light reference layer. */
export const COMPANY_FENCE_COLOR = '#64748b'

/** The polygon being drawn in the editor. */
export const DRAFT_FENCE_COLOR = '#2563eb'
