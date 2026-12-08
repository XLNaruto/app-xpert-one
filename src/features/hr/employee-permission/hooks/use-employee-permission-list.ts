import { useCallback, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { usePagination } from '@/hooks/use-pagination'
import { getApiErrorMessage, isForbiddenError } from '@/lib/api-error'
import { useMyCompanies } from '@/features/company'
import { useDepartmentSelect } from '@/features/master/department'
import {
  useFetchAllPermissionEmployees,
  usePermissionDesignations,
  usePermissionEmployees,
} from '../api/use-employee-permissions'
import {
  EMPLOYEE_PERMISSION_DEFAULT_PAGE_SIZE,
  MAX_EMPLOYEES_PER_SAVE,
} from '../constants'
import { applySaveResult } from '../lib/employee-permission-mappers'
import type {
  EmployeePermissionSaveResult,
  PermissionEmployee,
  PermissionEmployeeFilters,
} from '../types'

/**
 * The left half of Employee Permissions: which company, which department and
 * designation to narrow by, the paged employee picker, and the selection.
 *
 * **Company → department → designation → employees.** Department and
 * designation are filters only and either can be skipped — a company without
 * departments goes straight to designations, and with neither the whole
 * company is listed.
 *
 * **The selection is a map of id → row, not a set of ids.** It outlives the
 * page and the filters (an owner can pick across designations), and the form
 * needs each person's current `permissions` to pre-fill the checkboxes — which
 * a row on another page can no longer supply. Only a company switch clears it:
 * a save is for ONE company.
 */
export function useEmployeePermissionList() {
  const { companies, selectedCompanyId, isLoading: isCompaniesLoading } = useMyCompanies()

  /** The company picked here; until then, the session's active one. */
  const [pickedCompanyId, setPickedCompanyId] = useState<number | null>(null)
  const companyId = pickedCompanyId ?? selectedCompanyId

  const [departmentId, setDepartmentIdState] = useState<number | null>(null)
  const [designationId, setDesignationIdState] = useState<number | null>(null)

  const pagination = usePagination(EMPLOYEE_PERMISSION_DEFAULT_PAGE_SIZE)
  const { limit, params, onPaginationChange, setSearch } = pagination

  const [selected, setSelected] = useState<Map<number, PermissionEmployee>>(new Map())

  const departments = useDepartmentSelect({
    companyId: companyId ?? undefined,
    enabled: companyId != null,
    selected: departmentId != null ? String(departmentId) : undefined,
  })
  const designations = usePermissionDesignations(companyId, departmentId)

  const filters = useMemo<PermissionEmployeeFilters | null>(
    () => (companyId == null ? null : { companyId, departmentId, designationId }),
    [companyId, departmentId, designationId],
  )

  const list = usePermissionEmployees(filters, params)
  const rows = useMemo(() => list.data?.items ?? [], [list.data])
  const total = list.data?.total ?? 0

  const firstPage = useCallback(
    () => onPaginationChange({ limit, offset: 0 }),
    [limit, onPaginationChange],
  )

  /** A different company is a different save — the narrowing and the selection go. */
  const setCompanyId = useCallback(
    (id: number | null) => {
      setPickedCompanyId(id)
      setDepartmentIdState(null)
      setDesignationIdState(null)
      setSelected(new Map())
      setSearch('')
      firstPage()
    },
    [firstPage, setSearch],
  )

  /** A designation belongs to the company, but the list offered follows the department. */
  const setDepartmentId = useCallback(
    (id: number | null) => {
      setDepartmentIdState(id)
      setDesignationIdState(null)
      firstPage()
    },
    [firstPage],
  )

  const setDesignationId = useCallback(
    (id: number | null) => {
      setDesignationIdState(id)
      firstPage()
    },
    [firstPage],
  )

  /* ── Selection ── */

  const toggleRow = useCallback((row: PermissionEmployee) => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(row.id)) next.delete(row.id)
      else next.set(row.id, row)
      return next
    })
  }, [])

  const pageSelected = rows.length > 0 && rows.every((row) => selected.has(row.id))
  const pagePartlySelected = !pageSelected && rows.some((row) => selected.has(row.id))

  /** Ticks or clears THIS page, leaving any off-page selection alone. */
  const togglePage = useCallback(() => {
    setSelected((prev) => {
      const allOn = rows.length > 0 && rows.every((row) => prev.has(row.id))
      const next = new Map(prev)
      for (const row of rows) {
        if (allOn) next.delete(row.id)
        else next.set(row.id, row)
      }
      return next
    })
  }, [rows])

  const fetchAll = useFetchAllPermissionEmployees()
  const [isSelectingAll, setIsSelectingAll] = useState(false)

  /**
   * "Select all" — every employee the filters reach, not just this page. The
   * common case: one designation, everyone in it.
   */
  const selectAllMatching = useCallback(async () => {
    if (!filters) return
    setIsSelectingAll(true)
    try {
      const all = await fetchAll({ ...filters, search: params.search })
      setSelected((prev) => {
        const next = new Map(prev)
        for (const row of all.items) next.set(row.id, row)
        return next
      })
      if (all.items.length > 0) {
        toast.success(
          `Selected ${all.items.length} Employee${all.items.length === 1 ? '' : 's'}.`,
        )
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't select every employee."))
    } finally {
      setIsSelectingAll(false)
    }
  }, [fetchAll, filters, params.search])

  const clearSelection = useCallback(() => setSelected(new Map()), [])

  /** Drop employees the server says no longer work in the company. */
  const deselect = useCallback((ids: readonly number[]) => {
    setSelected((prev) => {
      const next = new Map(prev)
      for (const id of ids) next.delete(id)
      return next
    })
  }, [])

  /** Fold a save back onto the selected rows, so the pre-fill reads what was stored. */
  const applySaved = useCallback((result: EmployeePermissionSaveResult) => {
    const saved = new Set(result.employeeIds)
    setSelected((prev) => {
      const next = new Map(prev)
      for (const [id, row] of prev) {
        if (saved.has(id)) next.set(id, applySaveResult(row, result))
      }
      return next
    })
  }, [])

  const selectedEmployees = useMemo(() => [...selected.values()], [selected])

  const companyOptions = useMemo(
    () => companies.map((company) => ({ label: company.name, value: String(company.id) })),
    [companies],
  )

  const designationOptions = useMemo(
    () =>
      (designations.data ?? []).map((designation) => ({
        label: `${designation.name} (${designation.employeeCount})`,
        value: String(designation.id),
      })),
    [designations.data],
  )

  const isForbidden = isForbiddenError(list.error)

  return {
    ...pagination,

    /* Company */
    companyId,
    setCompanyId,
    companyOptions,
    isCompaniesLoading,

    /* Department / designation */
    departmentId,
    setDepartmentId,
    departments,
    /** The company has no departments at all — the picker steps aside. */
    hasNoDepartments:
      !departments.loading && departments.options.length === 0 && !departments.error,
    designationId,
    setDesignationId,
    designationOptions,
    isDesignationsLoading: designations.isLoading,

    /* Employees */
    rows,
    total,
    isLoading: list.isPending && filters != null,
    isError: list.isError,
    error: list.error,
    isForbidden,
    forbiddenMessage: isForbidden ? getApiErrorMessage(list.error) : undefined,

    /* Selection */
    selected,
    selectedEmployees,
    selectedCount: selected.size,
    toggleRow,
    togglePage,
    pageSelected,
    pagePartlySelected,
    selectAllMatching,
    isSelectingAll,
    /** More match than one save may carry — "Select all" would overshoot. */
    tooManyToSelect: total > MAX_EMPLOYEES_PER_SAVE,
    clearSelection,
    deselect,
    applySaved,
  }
}
