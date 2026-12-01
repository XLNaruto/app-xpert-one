import {
  CalendarDays,
  Eye,
  History,
  Loader2,
  Mail,
  Pencil,
  ScanFace,
  Trash2,
  UserMinus,
  UserPlus,
} from 'lucide-react'
import { ImageWithFallback } from '@/components/common/image-with-fallback'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { RowActionsMenu, type RowAction } from '@/components/common/row-actions-menu'
import { useMediaUrl } from '@/hooks/use-media-url'
import type { Employee } from '../types'
import { EmployeeCodeBadge } from '@/components/common/employee-code-badge'

/** The list's presentational cells, kept out of the page's column definitions. */

/**
 * Photo, name and employee code in one cell — the column a reader scans by. The
 * code sits under the name because it's what tells two people with the same name
 * apart, and it's how the API's search matches too. Someone whose service in the
 * company is closed carries an "Exited" badge.
 */
export function EmployeeIdentityCell({ employee }: { employee: Employee }) {
  const label = [employee.prefix, employee.name].filter(Boolean).join(' ')
  const photoUrl = useMediaUrl(employee.photo)

  return (
    <div className="flex items-center gap-3">
      <ImageWithFallback
        src={photoUrl}
        alt={employee.name || 'Employee photo'}
        wrapperClassName="size-9 shrink-0 rounded-full ring-1 ring-border"
        className="object-cover"
      />
      <div className="leading-tight">
        <span className="flex items-center gap-1.5 font-medium text-foreground">
          {label || 'N/A'}
          {/* Their service here is closed — relieved, or transferred to another company. */}
          {employee.exit && <Badge variant="destructive">Exited</Badge>}
        </span>
        {employee.code ? (
          <EmployeeCodeBadge code={employee.code} className="mt-0.5" />
        ) : (
          <span className="block text-xs text-muted-foreground">No code yet</span>
        )}
      </div>
    </div>
  )
}

/**
 * The list's row actions, collapsed behind one "Actions" dropdown so the column
 * stays one button wide however many entries the row grows.
 *
 * View and Edit are the two ways into the record and are always there. The rest
 * are optional: each renders only when its handler is passed, so nothing dead
 * shows in the menu. Service History opens the wizard straight on step 8 —
 * closing a posting is the register's own action, and reaching it shouldn't mean
 * walking the whole wizard. Delete (`employees:delete`) soft-deletes the record;
 * taking someone off strength is still closing their open posting from the
 * Service History tab.
 */
export function EmployeeRowActions({
  onView,
  onEdit,
  onServiceHistory,
  onViewFaces,
  onDeleteFaces,
  faceCount = 0,
  onDelete,
  onExit,
  onRejoin,
  onViewAttendance,
  onAppointmentLetter,
}: {
  /** Omitted when the role may not read / edit an employee — the entry is dropped. */
  onView?: () => void
  onEdit?: () => void
  /** Jumps into the Employee Service History step of the wizard. */
  onServiceHistory?: () => void
  /** Both shown only when the row actually carries face images. */
  onViewFaces?: () => void
  onDeleteFaces?: () => void
  faceCount?: number
  onDelete?: () => void
  /** Closes the open posting (Leave Service) — only offered while one is open. */
  onExit?: () => void
  /** Opens Rejoin — only offered on an exited employee. */
  onRejoin?: () => void
  onViewAttendance?: () => void
  onAppointmentLetter?: () => void
}) {
  const actions: RowAction[] = []

  if (onView) actions.push({ label: 'View Details', icon: Eye, onSelect: onView })
  if (onEdit) actions.push({ label: 'Edit Details', icon: Pencil, onSelect: onEdit })
  if (onServiceHistory)
    actions.push({
      label: 'Service History',
      icon: History,
      onSelect: onServiceHistory,
    })

  // An employee with no enrolled face has nothing to show and nothing to clear,
  // so both entries are absent rather than disabled.
  if (faceCount > 0) {
    if (onViewFaces)
      actions.push({
        label: `View Faces (${faceCount})`,
        icon: ScanFace,
        onSelect: onViewFaces,
      })
    // Clearing is reachable without opening the dialog first — the confirm names
    // the count, so the menu is a safe place for it.
    if (onDeleteFaces)
      actions.push({
        label: 'Delete Faces',
        icon: Trash2,
        onSelect: onDeleteFaces,
        destructive: true,
      })
  }

  if (onDelete)
    actions.push({ label: 'Delete', icon: Trash2, onSelect: onDelete, destructive: true })
  if (onExit)
    actions.push({ label: 'Exit Employee', icon: UserMinus, onSelect: onExit, destructive: true })
  if (onRejoin) actions.push({ label: 'Rejoin', icon: UserPlus, onSelect: onRejoin })
  if (onViewAttendance)
    actions.push({
      label: 'View Attendance',
      icon: CalendarDays,
      onSelect: onViewAttendance,
    })
  if (onAppointmentLetter)
    actions.push({
      label: 'Appointment Letter',
      icon: Mail,
      onSelect: onAppointmentLetter,
    })

  return <RowActionsMenu actions={actions} />
}

/**
 * The row's "Geo-fence" switch. `pending` is the value being saved — shown in
 * place of the stored one, disabled, with a loader beside it until the server
 * answers. Without `onChange` it is read-only (no `employees:update`, or an
 * exited employee, who can't punch anyway).
 */
export function EmployeeGeoFenceCell({
  employee,
  pending,
  onChange,
}: {
  employee: Employee
  pending?: boolean
  onChange?: (enabled: boolean) => void
}) {
  const isSaving = pending !== undefined
  const checked = isSaving ? pending : employee.isGeoFenceEnabled

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={!onChange || isSaving}
        aria-label={`Geo-fence for ${employee.name || 'this employee'}`}
      />
      {isSaving && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
    </div>
  )
}

/**
 * The row's "Talk" status — read-only. Talk is switched in step 1 of the
 * employee record, where a first login also needs an email and password.
 */
export function EmployeeTalkCell({ employee }: { employee: Employee }) {
  return employee.isTalkEnabled ? (
    <Badge variant="success">Enabled</Badge>
  ) : (
    <Badge variant="secondary">Disabled</Badge>
  )
}
