import { useCallback } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import type { PageParams } from '@/lib/pagination'
import {
  fetchAllPermissionEmployees,
  fetchEmployeePermissionCatalog,
  fetchPermissionDesignations,
  fetchPermissionEmployees,
} from './employee-permission-api'
import type { PermissionEmployeeFilters } from '../types'

/**
 * GET /user/employee-permissions/catalog — one per account, changing only with
 * the plan, so it is held for the session. A save refused with "not in your
 * plan" invalidates it.
 */
export function useEmployeePermissionCatalog() {
  return useQuery({
    queryKey: queryKeys.employeePermission.catalog(),
    queryFn: fetchEmployeePermissionCatalog,
    staleTime: Infinity,
  })
}

/** GET /user/employee-permissions/designations — for the designation dropdown. */
export function usePermissionDesignations(
  companyId: number | null,
  departmentId: number | null,
) {
  return useQuery({
    queryKey: queryKeys.employeePermission.designations(companyId ?? 0, departmentId),
    queryFn: () => fetchPermissionDesignations(companyId as number, departmentId),
    enabled: companyId != null,
  })
}

/** GET /user/employee-permissions/employees — one page of the picker. */
export function usePermissionEmployees(
  filters: PermissionEmployeeFilters | null,
  params: PageParams,
) {
  return useQuery({
    queryKey: queryKeys.employeePermission.employees(
      { ...(filters ?? {}) },
      params,
    ),
    queryFn: () => fetchPermissionEmployees(filters as PermissionEmployeeFilters, params),
    enabled: filters != null,
    placeholderData: keepPreviousData,
  })
}

/**
 * Re-reads a refused save asks for: the catalog when the plan changed under the
 * screen, the employee list when someone left the company.
 */
export function useRefreshEmployeePermissions() {
  const queryClient = useQueryClient()
  return {
    catalog: useCallback(
      () =>
        queryClient.invalidateQueries({ queryKey: queryKeys.employeePermission.catalog() }),
      [queryClient],
    ),
    employees: useCallback(
      () =>
        queryClient.invalidateQueries({
          queryKey: queryKeys.employeePermission.employeesAll(),
        }),
      [queryClient],
    ),
  }
}

/**
 * "Select all matching" — every employee the filters reach, read on demand
 * rather than kept mounted. Always fresh: what is about to be saved over must
 * be what the server holds now.
 */
export function useFetchAllPermissionEmployees() {
  const queryClient = useQueryClient()
  return useCallback(
    (filters: PermissionEmployeeFilters) =>
      queryClient.fetchQuery({
        queryKey: queryKeys.employeePermission.employeesMatching({ ...filters }),
        queryFn: () => fetchAllPermissionEmployees(filters),
        staleTime: 0,
      }),
    [queryClient],
  )
}
