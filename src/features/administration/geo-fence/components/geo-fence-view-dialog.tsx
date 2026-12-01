import { Pencil } from 'lucide-react'
import { DetailItem } from '@/components/common/detail-item'
import { GeoFenceOverviewMap } from '@/components/maps/geo-fence-overview-map'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { COMPANY_FENCE_COLOR, DEFAULT_MAP_CENTER, FENCE_COLORS } from '../constants'
import { fenceStatusLabel, formatIstDateTime } from '../lib/geo-fence-mappers'
import type { DepartmentFence, GeoPoint } from '../types'

interface GeoFenceViewDialogProps {
  /** The department to show — `null` keeps the dialog closed. */
  department: DepartmentFence | null
  onClose: () => void
  /** The company's fence, drawn underneath as a dashed outline. */
  companyFence?: GeoPoint[] | null
  /** Given only when the user may edit — opens the editor on this fence. */
  onEdit?: () => void
}

/** One department's fence on a map, read-only, with its key facts. */
export function GeoFenceViewDialog({
  department,
  onClose,
  companyFence,
  onEdit,
}: GeoFenceViewDialogProps) {
  if (!department) return null

  const fences = department.fence
    ? [
        {
          id: department.departmentId,
          label: department.departmentName,
          points: department.fence,
          color: FENCE_COLORS[0],
        },
      ]
    : []

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showClose
        onClose={onClose}
        className="flex max-h-[92vh] max-w-4xl flex-col gap-0 p-0"
      >
        <div className="border-b border-border px-6 py-4 pr-12">
          <DialogTitle>Geo-fence — {department.departmentName}</DialogTitle>
          <DialogDescription>
            {companyFence?.length
              ? 'The Dashed Grey Outline Is the Company Fence.'
              : 'This Company Has No Fence of Its Own.'}
          </DialogDescription>
        </div>

        <div className="px-6 pt-4">
          <GeoFenceOverviewMap
            className="h-[55vh]"
            base={companyFence}
            baseColor={COMPANY_FENCE_COLOR}
            fences={fences}
            defaultCenter={DEFAULT_MAP_CENTER}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 px-6 py-4 sm:grid-cols-4">
          <DetailItem label="Status" value={fenceStatusLabel(department)} />
          <DetailItem label="Branch" value={department.branchName ?? 'Company Level'} />
          <DetailItem
            label="Employees Checked"
            value={`${department.enabledEmployeeCount} of ${department.employeeCount}`}
          />
          <DetailItem label="Last Updated" value={formatIstDateTime(department.updatedAt)} />
        </div>

        <div className="flex justify-end gap-3 border-t border-border px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {onEdit && (
            <Button type="button" onClick={onEdit}>
              <Pencil /> Edit Fence
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
