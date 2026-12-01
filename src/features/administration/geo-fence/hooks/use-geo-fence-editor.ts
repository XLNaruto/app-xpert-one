import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-error'
import { MIN_FENCE_POINTS } from '../constants'
import { geoFenceDraftSchema } from '../schemas'
import { useGeoFence } from '../api/use-geo-fence'
import { useSaveGeoFence } from '../api/use-geo-fence-mutations'
import type { FenceTarget, GeoPoint } from '../types'

/**
 * The draw/edit dialog: reads the fence fresh, holds the draft polygon, checks
 * it (≥ 3 corners, lat/long in range) and saves it whole with the PUT.
 *
 * Opens on the row's own fence so the map shows something at once, then swaps
 * in the server's copy when it arrives — unless the user has already started
 * drawing.
 */
export function useGeoFenceEditor(target: FenceTarget | null, onDone: () => void) {
  const open = target !== null
  const fresh = useGeoFence(target?.companyId ?? null, target?.departmentId ?? null, open)
  const save = useSaveGeoFence()

  const [points, setPoints] = useState<GeoPoint[]>([])
  const [touched, setTouched] = useState(false)
  /** Bumped whenever the draft is replaced wholesale, so the map redraws it. */
  const [revision, setRevision] = useState(0)

  const replace = (next: GeoPoint[]) => {
    setPoints(next)
    setRevision((r) => r + 1)
  }

  // A new target → start from its row's fence.
  useEffect(() => {
    setTouched(false)
    replace(target?.fence ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  // The fresh read lands → use it, unless the user is already mid-drawing.
  useEffect(() => {
    if (!open || touched || fresh.data === undefined) return
    replace(fresh.data ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh.data])

  /** Every change from the map (click, drag, remove). */
  const onPointsChange = (next: GeoPoint[]) => {
    setTouched(true)
    setPoints(next)
  }

  const undo = () => {
    setTouched(true)
    replace(points.slice(0, -1))
  }

  const reset = () => {
    setTouched(true)
    replace([])
  }

  const validation = geoFenceDraftSchema.safeParse(points)
  const canSave = validation.success && !save.isPending
  const error =
    points.length > 0 && !validation.success ? validation.error.issues[0]?.message : undefined

  const submit = () => {
    if (!target) return
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? 'Check the drawn points')
      return
    }
    save.mutate(
      { companyId: target.companyId, departmentId: target.departmentId, points },
      {
        onSuccess: () => {
          toast.success('Geo-fence Saved')
          onDone()
        },
        onError: (err) => toast.error(getApiErrorMessage(err, "Couldn't save the geo-fence")),
      },
    )
  }

  return {
    points,
    revision,
    onPointsChange,
    undo,
    reset,
    pointsNeeded: Math.max(0, MIN_FENCE_POINTS - points.length),
    error,
    canSave,
    submit,
    isSaving: save.isPending,
    isLoadingFence: fresh.isFetching,
  }
}
