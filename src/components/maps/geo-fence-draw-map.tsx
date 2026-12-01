import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import {
  Circle,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { Crosshair, Layers, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { FENCE_FIT_MAX_ZOOM, FENCE_MAX_ZOOM, FenceMapTiles } from './fence-map-tiles'

/** A polygon corner. Structurally the same as a feature's `GeoPoint`. */
export interface FenceLatLng {
  lat: number
  lng: number
}

interface GeoFenceDrawMapProps {
  /** The draft polygon's corners, in order. */
  points: FenceLatLng[]
  /**
   * Bump whenever `points` is replaced from outside the map (load, undo, reset).
   * A replacement that brings a fence onto an empty map frames it.
   */
  revision: number
  /** Every edit made on the map — a click adds a corner, a drag moves one, a right-click removes one. */
  onChange: (points: FenceLatLng[]) => void
  /** A boundary drawn underneath for reference (the company's fence while editing a department). */
  reference?: FenceLatLng[] | null
  color?: string
  referenceColor?: string
  /** Where to open when there's nothing to frame. */
  defaultCenter?: FenceLatLng
  className?: string
}

/** A corner handle — a white dot ringed in the fence colour. */
const vertexIcon = (color: string) =>
  L.divIcon({
    className: '',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `<div style="width:14px;height:14px;border-radius:9999px;background:#fff;border:2px solid ${color};box-shadow:0 1px 2px rgba(0,0,0,.4);cursor:move"></div>`,
  })

/** An edge's midpoint handle — drag it to insert a corner there. */
const midpointIcon = (color: string) =>
  L.divIcon({
    className: '',
    iconSize: [10, 10],
    iconAnchor: [5, 5],
    html: `<div style="width:10px;height:10px;border-radius:9999px;background:${color};opacity:.55;border:1px solid #fff;cursor:copy"></div>`,
  })

/** "You are here" — a map pin, anchored at its tip. */
const myLocationIcon = L.divIcon({
  className: '',
  iconSize: [28, 36],
  iconAnchor: [14, 36],
  html: `<svg width="28" height="36" viewBox="0 0 28 36" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))"><path d="M14 0C6.3 0 0 6.2 0 13.9 0 24.3 14 36 14 36s14-11.7 14-22.1C28 6.2 21.7 0 14 0z" fill="#ef4444"/><circle cx="14" cy="14" r="5.5" fill="#fff"/></svg>`,
})

const toPoint = (ll: L.LatLng): FenceLatLng => ({ lat: ll.lat, lng: ll.lng })

/** Map clicks add a corner at the end. */
function ClickToAdd({ onAdd }: { onAdd: (p: FenceLatLng) => void }) {
  useMapEvents({ click: (e) => onAdd(toPoint(e.latlng)) })
  return null
}

/** Frames the fence when one is loaded onto an empty map, or the reference when nothing is drawn. */
function FitOnLoad({
  points,
  revision,
  reference,
}: {
  points: FenceLatLng[]
  revision: number
  reference?: FenceLatLng[] | null
}) {
  const map = useMap()
  const pointsRef = useRef(points)
  pointsRef.current = points
  const lastCount = useRef(0)

  // A replaced draft: frame it only if the map had nothing drawn before.
  useEffect(() => {
    const pts = pointsRef.current
    if (lastCount.current === 0 && pts.length > 0) {
      if (pts.length === 1) map.setView(pts[0], FENCE_FIT_MAX_ZOOM)
      else map.fitBounds(L.latLngBounds(pts), { padding: [48, 48], maxZoom: FENCE_FIT_MAX_ZOOM })
    }
    lastCount.current = pts.length
  }, [map, revision])

  useEffect(() => {
    lastCount.current = points.length
  }, [points.length])

  // Nothing drawn yet → open on the reference so the user starts in the right place.
  useEffect(() => {
    if (pointsRef.current.length === 0 && reference && reference.length > 0) {
      map.fitBounds(L.latLngBounds(reference), { padding: [48, 48], maxZoom: FENCE_FIT_MAX_ZOOM })
    }
  }, [map, reference])

  return null
}

/** Hands the Leaflet map out of `<MapContainer>` for the toolbar buttons. */
function MapHandle({ onReady }: { onReady: (map: L.Map) => void }) {
  const map = useMap()
  useEffect(() => {
    onReady(map)
    // Mounted inside an opening dialog, the container's size settles a beat
    // later — re-measure so tiles don't render half-grey.
    const t = window.setTimeout(() => map.invalidateSize(), 200)
    return () => window.clearTimeout(t)
  }, [map, onReady])
  return null
}

/**
 * Leaflet polygon editor — no API key needed. Click the map to add a corner,
 * drag a corner to move it, drag an edge's midpoint dot to insert one, and
 * right-click a corner to remove it. The polygon closes itself — the last
 * corner joins the first.
 */
export function GeoFenceDrawMap({
  points,
  revision,
  onChange,
  reference,
  color = '#2563eb',
  referenceColor = '#64748b',
  defaultCenter = { lat: 22.3, lng: 70.8 },
  className,
}: GeoFenceDrawMapProps) {
  const [satellite, setSatellite] = useState(false)
  const [map, setMap] = useState<L.Map | null>(null)

  const vIcon = useMemo(() => vertexIcon(color), [color])
  const mIcon = useMemo(() => midpointIcon(color), [color])

  const moveCorner = (index: number, p: FenceLatLng) =>
    onChange(points.map((old, i) => (i === index ? p : old)))
  const removeCorner = (index: number) => onChange(points.filter((_, i) => i !== index))
  const insertCorner = (after: number, p: FenceLatLng) =>
    onChange([...points.slice(0, after + 1), p, ...points.slice(after + 1)])

  /** Edge midpoints — only once there's a closed shape to have edges. */
  const midpoints = useMemo(
    () =>
      points.length < 3
        ? []
        : points.map((p, i) => {
            const next = points[(i + 1) % points.length]
            return { after: i, lat: (p.lat + next.lat) / 2, lng: (p.lng + next.lng) / 2 }
          }),
    [points],
  )

  /** Where the device says it is, and how sure it is (metres). */
  const [myLocation, setMyLocation] = useState<(FenceLatLng & { accuracy: number }) | null>(null)
  const [locating, setLocating] = useState(false)

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Location Is Not Available in This Browser')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setMyLocation({ ...here, accuracy: pos.coords.accuracy })
        map?.setView(here, FENCE_FIT_MAX_ZOOM)
      },
      (err) => {
        setLocating(false)
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? 'Location Permission Was Denied — Allow It in the Browser to Use My Location'
            : "Couldn't Find Your Location",
        )
      },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  return (
    <div className={cn('flex select-none flex-col gap-3', className)}>
      <div className="flex flex-wrap items-stretch justify-end gap-2">
        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm transition-colors hover:bg-accent"
        >
          {locating ? <Loader2 className="size-4 animate-spin" /> : <Crosshair className="size-4" />}
          My Location
        </button>
        <button
          type="button"
          onClick={() => setSatellite((s) => !s)}
          className={cn(
            'flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm transition-colors hover:bg-accent',
            satellite ? 'border-primary text-primary' : 'border-input',
          )}
        >
          <Layers className="size-4" /> Satellite
        </button>
      </div>

      <div className="relative min-h-[320px] flex-1 overflow-hidden rounded-lg border border-input">
        <MapContainer
          center={defaultCenter}
          zoom={6}
          maxZoom={FENCE_MAX_ZOOM}
          scrollWheelZoom
          doubleClickZoom={false}
          className="absolute inset-0 z-0 cursor-crosshair"
          style={{ height: '100%', width: '100%' }}
        >
          <FenceMapTiles satellite={satellite} />
          <MapHandle onReady={setMap} />
          <ClickToAdd onAdd={(p) => onChange([...points, p])} />
          <FitOnLoad points={points} revision={revision} reference={reference} />

          {reference && reference.length > 0 && (
            <Polygon
              positions={reference}
              interactive={false}
              pathOptions={{
                color: referenceColor,
                weight: 1.5,
                opacity: 0.8,
                fillColor: referenceColor,
                fillOpacity: 0.08,
                dashArray: '6 4',
              }}
            />
          )}

          {points.length >= 3 ? (
            <Polygon
              positions={points}
              interactive={false}
              pathOptions={{ color, weight: 2, fillColor: color, fillOpacity: 0.2 }}
            />
          ) : points.length === 2 ? (
            <Polyline positions={points} interactive={false} pathOptions={{ color, weight: 2 }} />
          ) : null}

          {myLocation && (
            <>
              <Circle
                center={myLocation}
                radius={myLocation.accuracy}
                interactive={false}
                pathOptions={{ color: '#ef4444', weight: 1, fillColor: '#ef4444', fillOpacity: 0.08 }}
              />
              <Marker
                position={myLocation}
                icon={myLocationIcon}
                interactive={false}
                keyboard={false}
                zIndexOffset={-100}
              />
            </>
          )}

          {midpoints.map((m) => (
            <Marker
              key={`mid-${m.after}-${points.length}`}
              position={m}
              icon={mIcon}
              draggable
              eventHandlers={{
                dragend: (e) => insertCorner(m.after, toPoint((e.target as L.Marker).getLatLng())),
              }}
            />
          ))}

          {points.map((p, i) => (
            <Marker
              key={`v-${i}-${points.length}`}
              position={p}
              icon={vIcon}
              draggable
              title="Drag to Move · Right-click to Remove"
              eventHandlers={{
                dragend: (e) => moveCorner(i, toPoint((e.target as L.Marker).getLatLng())),
                contextmenu: (e) => {
                  L.DomEvent.stop(e)
                  removeCorner(i)
                },
              }}
            />
          ))}
        </MapContainer>
      </div>
    </div>
  )
}
