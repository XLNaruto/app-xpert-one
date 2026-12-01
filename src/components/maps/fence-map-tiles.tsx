import { useEffect } from 'react'
import { TileLayer, useMap } from 'react-leaflet'
import { env } from '@/config/env'

/**
 * Keyless base layers for the fence maps — OpenStreetMap streets (or whatever
 * `VITE_MAP_TILE_URL` points at) and Esri World Imagery for the satellite view,
 * which is what makes a site's walls and gates visible while drawing.
 */
/**
 * The closest auto-framing goes. Past each layer's `maxNativeZoom` the last real
 * tile is upscaled, so going this deep stays sharp enough to frame a small site.
 */
export const FENCE_FIT_MAX_ZOOM = 20

/** The deepest the user can zoom by hand. */
export const FENCE_MAX_ZOOM = 22

const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'

/** Drops Leaflet's own "🇺🇦 Leaflet |" prefix from the attribution corner. */
function NoLeafletPrefix() {
  const map = useMap()
  useEffect(() => {
    map.attributionControl?.setPrefix(false)
  }, [map])
  return null
}

export function FenceMapTiles({ satellite = false }: { satellite?: boolean }) {
  return (
    <>
      <NoLeafletPrefix />
      <BaseLayer satellite={satellite} />
    </>
  )
}

function BaseLayer({ satellite }: { satellite: boolean }) {
  return satellite ? (
    <TileLayer
      key="satellite"
      url={SATELLITE_URL}
      maxZoom={FENCE_MAX_ZOOM}
      // Esri has imagery to ~z18 in most of India; past it, upscale the last
      // real tile instead of showing its "Map data not yet available" placeholder.
      maxNativeZoom={18}
      attribution="Tiles &copy; Esri"
    />
  ) : (
    <TileLayer
      key="streets"
      url={env.VITE_MAP_TILE_URL}
      maxZoom={FENCE_MAX_ZOOM}
      maxNativeZoom={19}
      attribution="&copy; OpenStreetMap"
    />
  )
}
