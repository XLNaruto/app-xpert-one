import type { LucideIcon } from 'lucide-react'
import { MapPinned, Pencil, PencilLine, Trash2 } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

function ActionButton({
  label,
  icon: Icon,
  onClick,
  className,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
  className: string
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          className={cn(
            'grid size-8 cursor-pointer place-items-center rounded-lg transition-colors',
            className,
          )}
        >
          <Icon className="size-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * A fence row's actions — View on Map · Draw (no fence) or Edit (has one) · Clear.
 * Pass only the handlers the user may use; each renders only when given.
 */
export function FenceRowActions({
  onViewOnMap,
  onDraw,
  onEdit,
  onClear,
}: {
  onViewOnMap?: () => void
  onDraw?: () => void
  onEdit?: () => void
  onClear?: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      {onViewOnMap && (
        <ActionButton
          label="View on Map"
          icon={MapPinned}
          onClick={onViewOnMap}
          className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 dark:text-emerald-400"
        />
      )}
      {onDraw && (
        <ActionButton
          label="Draw Fence"
          icon={PencilLine}
          onClick={onDraw}
          className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400"
        />
      )}
      {onEdit && (
        <ActionButton
          label="Edit Fence"
          icon={Pencil}
          onClick={onEdit}
          className="bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 dark:text-blue-400"
        />
      )}
      {onClear && (
        <ActionButton
          label="Clear Fence"
          icon={Trash2}
          onClick={onClear}
          className="bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
        />
      )}
    </div>
  )
}
