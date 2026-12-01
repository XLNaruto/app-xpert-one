import { Check, Eraser, Loader2, Undo2 } from 'lucide-react'
import { GeoFenceDrawMap } from '@/components/maps/geo-fence-draw-map'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  COMPANY_FENCE_COLOR,
  DEFAULT_MAP_CENTER,
  DRAFT_FENCE_COLOR,
} from '../constants'
import { useGeoFenceEditor } from '../hooks/use-geo-fence-editor'
import type { FenceTarget, GeoPoint } from '../types'

interface GeoFenceEditorDialogProps {
  /** What's being drawn — `null` keeps the dialog closed. */
  target: FenceTarget | null
  onClose: () => void
  /** The company's fence, drawn underneath while a department is edited. */
  companyFence?: GeoPoint[] | null
}

/** Draw / redraw one fence on a map and save it whole. */
export function GeoFenceEditorDialog({ target, onClose, companyFence }: GeoFenceEditorDialogProps) {
  const editor = useGeoFenceEditor(target, onClose)
  if (!target) return null

  const isCompany = target.departmentId === null
  const isNew = !target.fence || target.fence.length === 0

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showClose
        onClose={onClose}
        className="flex max-h-[92vh] max-w-5xl flex-col gap-0 p-0"
      >
        <div className="border-b border-border px-6 py-4 pr-12">
          <DialogTitle>
            {isNew ? 'Draw' : 'Edit'} Geo-fence — {target.name}
          </DialogTitle>
          <DialogDescription>
            Click the Map to Add Corners. Drag a Corner to Move It, Drag an Edge's Midpoint Dot
            to Add One, or Right-click a Corner to Remove It.
            {!isCompany && companyFence?.length ? ' The Dashed Grey Outline Is the Company Fence.' : ''}
          </DialogDescription>
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-6 pt-4">
          <GeoFenceDrawMap
            className="h-[55vh]"
            points={editor.points}
            revision={editor.revision}
            onChange={editor.onPointsChange}
            reference={isCompany ? null : companyFence}
            color={DRAFT_FENCE_COLOR}
            referenceColor={COMPANY_FENCE_COLOR}
            defaultCenter={DEFAULT_MAP_CENTER}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 px-6 py-3 text-sm">
          <span className="tabular-nums text-foreground">
            {editor.points.length} {editor.points.length === 1 ? 'Point' : 'Points'}
          </span>
          {editor.isLoadingFence && (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Loading Saved Fence…
            </span>
          )}
          {editor.pointsNeeded > 0 ? (
            <span className="text-muted-foreground">
              Add {editor.pointsNeeded} More {editor.pointsNeeded === 1 ? 'Point' : 'Points'} to Save
            </span>
          ) : editor.error ? (
            <span className="text-destructive">{editor.error}</span>
          ) : null}
          <div className="ml-auto flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={editor.undo}
              disabled={editor.points.length === 0}
            >
              <Undo2 /> Undo Last Point
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={editor.reset}
              disabled={editor.points.length === 0}
            >
              <Eraser /> Start Over
            </Button>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={editor.submit} disabled={!editor.canSave}>
            {editor.isSaving ? <Loader2 className="animate-spin" /> : <Check />}
            Save Geo-fence
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
