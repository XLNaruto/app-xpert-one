import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Polygon, Tooltip, useMap } from 'react-leaflet'
import { cn } from '@/lib/utils'
import { FENCE_FIT_MAX_ZOOM, FENCE_MAX_ZOOM, FenceMapTiles } from './fence-map-tiles'
import type { FenceLatLng } from './geo-fence-draw-map'

export interface OverviewFence {
  id: number
  label: string
  points: FenceLatLng[]
  color: string
}

interface GeoFenceOverviewMapProps {
  /** Drawn first, light, click-through — the company's own fence. */
  base?: FenceLatLng[] | null
  baseColor?: string
  fences: OverviewFence[]
  /** The fence to emphasise (and zoom to). */
  highlightedId?: number | null
  onSelect?: (id: number) => void
  defaultCenter?: FenceLatLng
  className?: string
}

/** Frames every layer when the data changes, and the highlighted fence when it's picked. */
function Framer({
  all,
  focus,
}: {
  all: FenceLatLng[]
  focus: FenceLatLng[] | null
}) {
  const map = useMap()

  // Inside an opening dialog the container's size settles a beat later —
  // re-measure, then frame again so the fence isn't off-centre.
  useEffect(() => {
    const t = window.setTimeout(() => {
      map.invalidateSize()
      const target = focus && focus.length > 0 ? focus : all
      if (target.length > 0) map.fitBounds(L.latLngBounds(target), { padding: [40, 40], maxZoom: FENCE_FIT_MAX_ZOOM })
    }, 200)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map])

  useEffect(() => {
    if (all.length > 0) map.fitBounds(L.latLngBounds(all), { padding: [40, 40], maxZoom: FENCE_FIT_MAX_ZOOM })
  }, [map, all])

  useEffect(() => {
    if (focus && focus.length > 0) map.fitBounds(L.latLngBounds(focus), { padding: [80, 80], maxZoom: FENCE_FIT_MAX_ZOOM })
  }, [map, focus])

  return null
}

/**
 * Read-only Leaflet map of several fences at once — a base layer plus one
 * labelled polygon per fence. Clicking a polygon reports its id.
 */
export function GeoFenceOverviewMap({
  base,
  baseColor = '#64748b',
  fences,
  highlightedId = null,
  onSelect,
  defaultCenter = { lat: 22.3, lng: 70.8 },
  className,
}: GeoFenceOverviewMapProps) {
  const all = useMemo(
    () => [...(base ?? []), ...fences.flatMap((f) => f.points)],
    [base, fences],
  )
  const focus = useMemo(
    () => fences.find((f) => f.id === highlightedId)?.points ?? null,
    [fences, highlightedId],
  )

  return (
    <div className={cn('relative select-none overflow-hidden rounded-lg border border-input', className)}>
      <MapContainer
        center={defaultCenter}
        zoom={6}
        maxZoom={FENCE_MAX_ZOOM}
        scrollWheelZoom
        className="absolute inset-0 z-0"
        style={{ height: '100%', width: '100%' }}
      >
        <FenceMapTiles />
        <Framer all={all} focus={focus} />

        {base && base.length > 0 && (
          <Polygon
            positions={base}
            interactive={false}
            pathOptions={{
              color: baseColor,
              weight: 1.5,
              opacity: 0.7,
              fillColor: baseColor,
              fillOpacity: 0.06,
              dashArray: '6 4',
            }}
          />
        )}

        {fences.map((fence) => {
          const on = fence.id === highlightedId
          return (
            <Polygon
              key={`${fence.id}-${on ? 'on' : 'off'}`}
              positions={fence.points}
              pathOptions={{
                color: fence.color,
                weight: on ? 4 : 2,
                fillColor: fence.color,
                fillOpacity: on ? 0.35 : 0.18,
              }}
              eventHandlers={{ click: () => onSelect?.(fence.id) }}
            >
              <Tooltip permanent direction="top" offset={[0, -6]} className="!border-0 !bg-white/85 !px-1.5 !py-0.5 !text-xs !font-semibold !shadow-sm">
                {fence.label}
              </Tooltip>
            </Polygon>
          )
        })}
      </MapContainer>
    </div>
  )
}
