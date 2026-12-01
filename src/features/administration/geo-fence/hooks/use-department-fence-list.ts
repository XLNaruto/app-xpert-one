import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { usePagination } from '@/hooks/use-pagination'
import { getApiErrorMessage, isForbiddenError, isNotFoundError } from '@/lib/api-error'
import { useAuthStore } from '@/stores/auth-store'
import { useBranchSelect } from '@/features/master/branch'
import { GEO_FENCE_MAX_LIMIT, GEO_FENCE_PAGE_SIZE } from '../constants'
import { useDepartmentFences } from '../api/use-department-fences'
import { useSaveGeoFence } from '../api/use-geo-fence-mutations'
import { tabToHasFence } from '../lib/geo-fence-mappers'
import type { DepartmentFence, FenceTab, FenceTarget } from '../types'

/**
 * The department-wise Geo-fence screen: filters (branch, tab, search), the paged
 * list, the overview map, the draw/edit editor and the clear flow. The page
 * consumes this and only lays out markup.
 *
 * The company is the session's active one — switching it in the top bar is the
 * company picker, and it's in the query key, so the list follows it. The list
 * endpoint always sorts by department name, so no header offers to sort.
 */
export function useDepartmentFenceList() {
  const companyId = useAuthStore((state) => state.user?.companyId ?? null)

  const {
    params,
    limit,
    offset,
    search,
    setSearch,
    onPaginationChange: setPage,
  } = usePagination(GEO_FENCE_PAGE_SIZE)

  /** The table's "All" scrolls in batches; never ask past the endpoint's cap. */
  const onPaginationChange = useCallback(
    (next: { limit: number; offset: number }) =>
      setPage(next.limit < 0 ? { limit: GEO_FENCE_MAX_LIMIT, offset: 0 } : next),
    [setPage],
  )

  const [tab, setTabState] = useState<FenceTab>('all')
  const [branchId, setBranchIdState] = useState<number | null>(null)

  /** A different filter is a different result set — back to its first page. */
  const setTab = (next: string) => {
    setTabState(next as FenceTab)
    setPage({ limit, offset: 0 })
  }
  const setBranchFilter = (value: string) => {
    setBranchIdState(value ? Number(value) : null)
    setPage({ limit, offset: 0 })
  }
  const resetFilters = () => {
    setSearch('')
    setBranchFilter('')
  }

  /** Overview map on/off, and the row a polygon click picked out. */
  const [showMap, setShowMap] = useState(false)
  const [highlightedId, setHighlightedId] = useState<number | null>(null)

  // Another company's branch means nothing here.
  useEffect(() => {
    setBranchIdState(null)
    setHighlightedId(null)
  }, [companyId])

  const branchSelect = useBranchSelect({
    selected: branchId === null ? undefined : String(branchId),
    enabled: companyId !== null,
  })

  const query = useDepartmentFences(companyId, params, {
    branchId,
    hasFence: tabToHasFence(tab),
  })

  /** The read-only "View on Map" dialog — which department it shows (`null` = closed). */
  const [viewing, setViewing] = useState<DepartmentFence | null>(null)

  /** Close the viewer and open the editor on the same fence. */
  const editFromViewer = () => {
    if (!viewing) return
    const row = viewing
    setViewing(null)
    openDepartmentEditor(row)
  }

  /** The draw/edit editor — what it's drawing for (`null` = closed). */
  const [editing, setEditing] = useState<FenceTarget | null>(null)

  const openDepartmentEditor = (row: DepartmentFence) => {
    if (companyId === null) return
    setEditing({
      companyId,
      departmentId: row.departmentId,
      name: row.departmentName,
      fence: row.fence,
    })
  }

  const openCompanyEditor = () => {
    const company = query.data?.company
    if (!company) return
    setEditing({
      companyId: company.id,
      departmentId: null,
      name: company.name,
      fence: company.fence,
    })
  }

  /** The clear confirmation — a row, or the company itself. */
  const [pendingClear, setPendingClear] = useState<FenceTarget | null>(null)
  const saveFence = useSaveGeoFence()

  const askClearDepartment = (row: DepartmentFence) => {
    if (companyId === null) return
    setPendingClear({
      companyId,
      departmentId: row.departmentId,
      name: row.departmentName,
      fence: row.fence,
    })
  }

  const askClearCompany = () => {
    const company = query.data?.company
    if (!company) return
    setPendingClear({
      companyId: company.id,
      departmentId: null,
      name: company.name,
      fence: company.fence,
    })
  }

  const confirmClear = () => {
    if (!pendingClear) return
    saveFence.mutate(
      { companyId: pendingClear.companyId, departmentId: pendingClear.departmentId, points: null },
      {
        onSuccess: () => {
          toast.success('Geo-fence Cleared')
          setPendingClear(null)
        },
        onError: (err) => toast.error(getApiErrorMessage(err, "Couldn't clear the geo-fence")),
      },
    )
  }

  const isForbidden = isForbiddenError(query.error)
  const isCompanyMissing = isNotFoundError(query.error)

  return {
    companyId,
    company: query.data?.company ?? null,
    summary: query.data?.summary ?? null,
    rows: query.data?.items ?? [],
    total: query.data?.total ?? 0,
    limit,
    offset,
    onPaginationChange,
    search,
    setSearch,
    tab,
    setTab,
    branchId,
    setBranchFilter,
    branchSelect,
    resetFilters,
    /** Any filter that narrows the list — an empty result then isn't "no departments". */
    isFiltered: Boolean(search.trim()) || branchId !== null,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    isForbidden,
    forbiddenMessage: isForbidden ? getApiErrorMessage(query.error) : undefined,
    isCompanyMissing,
    showMap,
    setShowMap,
    highlightedId,
    setHighlightedId,
    viewing,
    setViewing,
    editFromViewer,
    editing,
    setEditing,
    openDepartmentEditor,
    openCompanyEditor,
    pendingClear,
    setPendingClear,
    askClearDepartment,
    askClearCompany,
    confirmClear,
    isClearing: saveFence.isPending,
  }
}
