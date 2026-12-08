import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { saveEmployeePermissions } from './employee-permission-api'
import type { EmployeePermissionSaveInput } from '../types'

/**
 * PUT /user/employee-permissions — then reload the employee list, so the
 * "Custom" badges and the next pre-fill read what was just stored.
 */
export function useSaveEmployeePermissions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: EmployeePermissionSaveInput) => saveEmployeePermissions(input),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.employeePermission.employeesAll(),
      })
    },
  })
}
