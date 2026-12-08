import { createFileRoute } from '@tanstack/react-router'
import { EmployeePermissionListPage } from '@/features/hr/employee-permission'

export const Route = createFileRoute('/_authenticated/hr/employee-permission/')({
  component: EmployeePermissionListPage,
})
