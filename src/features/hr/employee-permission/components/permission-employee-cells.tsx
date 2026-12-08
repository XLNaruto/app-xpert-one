import { ImageWithFallback } from '@/components/common/image-with-fallback'
import { EmployeeCodeBadge } from '@/components/common/employee-code-badge'
import { Badge } from '@/components/ui/badge'
import { useMediaUrl } from '@/hooks/use-media-url'
import { EMPLOYEE_APP_SWITCH } from '../constants'
import { employeeLabel } from '../lib/employee-permission-mappers'
import type { PermissionEmployee } from '../types'

/** Photo, name and code — the column the picker is scanned by. */
export function PermissionEmployeeCell({ employee }: { employee: PermissionEmployee }) {
  const photoUrl = useMediaUrl(employee.photo)
  const label = employeeLabel(employee)

  return (
    <div className="flex items-center gap-3">
      <ImageWithFallback
        src={photoUrl}
        alt={employee.name || 'Employee photo'}
        wrapperClassName="size-9 shrink-0 rounded-full ring-1 ring-border"
        className="object-cover"
      />
      <div className="min-w-0 leading-tight">
        <p className="truncate text-sm font-medium text-foreground">{label || 'N/A'}</p>
        <EmployeeCodeBadge code={employee.code} className="mt-0.5" />
      </div>
    </div>
  )
}

/** Department over designation, muted — where the person sits. */
export function PermissionPlacementCell({ employee }: { employee: PermissionEmployee }) {
  return (
    <div className="leading-tight">
      <p className="text-sm text-foreground">{employee.designationName || '—'}</p>
      <p className="text-xs text-muted-foreground">{employee.departmentName || 'No department'}</p>
    </div>
  )
}

/**
 * Full plan, Custom, or App off. "App off" wins: without the master switch the
 * employee sees nothing in the app, whatever else they hold.
 */
export function PermissionAccessCell({ employee }: { employee: PermissionEmployee }) {
  if (!employee.permissions.includes(EMPLOYEE_APP_SWITCH)) {
    return <Badge variant="destructive">App Off</Badge>
  }
  if (employee.isCustomised) {
    return (
      <Badge variant="warning" title={`${employee.removedPermissions.length} removed`}>
        Custom · {employee.removedPermissions.length} removed
      </Badge>
    )
  }
  return <Badge variant="success">Full Plan</Badge>
}
