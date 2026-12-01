import { useMemo } from 'react'
import { Link } from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import { AlertTriangle, Building, Map, MapPinOff, MapPinned } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/empty-state'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { FilterBar } from '@/components/common/filter-bar'
import { GeoFenceOverviewMap } from '@/components/maps/geo-fence-overview-map'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { DataTable, rowNumber } from '@/components/data-table'
import { Forbidden } from '@/features/error'
import { PERMISSIONS, useResourceAccess } from '@/features/permissions'
import { ScopedDataError } from '@/features/company'
import { cn } from '@/lib/utils'
import {
  COMPANY_FENCE_COLOR,
  DEFAULT_MAP_CENTER,
  FENCE_COLORS,
  FENCE_TABS,
  GEO_FENCE_PAGE_SIZE_OPTIONS,
} from '../constants'
import {
  fenceStatusLabel,
  formatIstDateTime,
  hasUnfencedEnabledEmployees,
} from '../lib/geo-fence-mappers'
import { useDepartmentFenceList } from '../hooks/use-department-fence-list'
import { GeoFenceOverviewHeader } from '../components/geo-fence-overview-header'
import { GeoFenceEditorDialog } from '../components/geo-fence-editor-dialog'
import { GeoFenceViewDialog } from '../components/geo-fence-view-dialog'
import { FenceRowActions } from '../components/fence-row-actions'
import type { DepartmentFence } from '../types'

/**
 * Administration → Geo-fence — every department of the active company with its
 * boundary: which sites are fenced, which aren't, and how many employees each
 * one affects. Draw / edit / clear one fence at a time.
 */
export function GeoFenceListPage() {
  const list = useDepartmentFenceList()
  const {
    rows,
    company,
    summary,
    highlightedId,
    setHighlightedId,
    setShowMap,
    setViewing,
    openDepartmentEditor,
    askClearDepartment,
  } = list

  // Draw needs `create` (no fence yet); Edit / Clear need `update`.
  const { canCreate, canUpdate } = useResourceAccess(PERMISSIONS.geoFence)

  const columns = useMemo<ColumnDef<DepartmentFence>[]>(
    () => [
      {
        id: 'serial',
        header: 'Sr No.',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap text-center text-muted-foreground' },
        cell: ({ row, table }) => (
          <span className="text-sm text-muted-foreground">{rowNumber(row, table)}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="text-xs font-medium uppercase">Actions</span>,
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap' },
        cell: ({ row }) => {
          const r = row.original
          return (
            <FenceRowActions
              onViewOnMap={r.hasFence ? () => setViewing(r) : undefined}
              onDraw={!r.hasFence && canCreate ? () => openDepartmentEditor(r) : undefined}
              onEdit={r.hasFence && canUpdate ? () => openDepartmentEditor(r) : undefined}
              onClear={r.hasFence && canUpdate ? () => askClearDepartment(r) : undefined}
            />
          )
        },
      },
      {
        id: 'department_name',
        header: 'Department',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => {
          const r = row.original
          const warn = hasUnfencedEnabledEmployees(r)
          return (
            <div
              className={cn(
                'flex items-center gap-2 rounded-md',
                highlightedId === r.departmentId && 'bg-primary/10 px-2 py-1 ring-1 ring-primary/40',
              )}
            >
              <span className="font-medium text-foreground">{r.departmentName}</span>
              {warn && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <AlertTriangle className="size-4 shrink-0 text-warning" />
                  </TooltipTrigger>
                  <TooltipContent>
                    {r.enabledEmployeeCount}{' '}
                    {r.enabledEmployeeCount === 1 ? 'Employee Has' : 'Employees Have'} Geo-fence ON
                    but This Department Has No Boundary
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          )
        },
      },
      {
        id: 'department_code',
        header: 'Code',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-mono text-sm">{row.original.departmentCode ?? '—'}</span>
        ),
      },
      {
        id: 'branch',
        header: 'Branch',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) =>
          row.original.branchName ?? (
            <span className="text-muted-foreground">Company Level</span>
          ),
      },
      {
        id: 'status',
        header: 'Fence Status',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <Badge variant={row.original.hasFence ? 'success' : 'secondary'}>
            {fenceStatusLabel(row.original)}
          </Badge>
        ),
      },
      {
        id: 'employees',
        header: 'Employees Checked',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => {
          const r = row.original
          return (
            <span
              className={cn(
                'tabular-nums',
                hasUnfencedEnabledEmployees(r) && 'font-medium text-warning',
              )}
            >
              {r.enabledEmployeeCount} of {r.employeeCount}
            </span>
          )
        },
      },
      {
        id: 'updated_at',
        header: 'Last Updated',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground tabular-nums">
            {formatIstDateTime(row.original.updatedAt)}
          </span>
        ),
      },
    ],
    [canCreate, canUpdate, highlightedId, setViewing, openDepartmentEditor, askClearDepartment],
  )

  /** Fenced rows of this page, coloured, for the overview map. */
  const mapFences = useMemo(
    () =>
      rows
        .filter((r) => r.fence && r.fence.length > 0)
        .map((r, i) => ({
          id: r.departmentId,
          label: r.departmentName,
          points: r.fence ?? [],
          color: FENCE_COLORS[i % FENCE_COLORS.length],
        })),
    [rows],
  )

  if (list.isForbidden) {
    return <Forbidden description={list.forbiddenMessage} />
  }

  const badge = (value: string) =>
    !summary
      ? null
      : value === 'fenced'
        ? summary.withFence
        : value === 'unfenced'
          ? summary.withoutFence
          : summary.total

  const emptyState =
    list.tab === 'fenced' && !list.isFiltered ? (
      <EmptyState
        icon={MapPinOff}
        title="No Department Has a Fence Yet"
        description="Open the Not Fenced Tab to Draw One."
      />
    ) : summary?.total === 0 && !list.isFiltered ? (
      <EmptyState
        icon={Building}
        title="No Departments Yet"
        description="Add Departments in the Department Master to Give Each Site Its Own Boundary."
        action={
          <Link to="/master/department" className={cn(buttonVariants({ variant: 'outline' }))}>
            Go to Department Master
          </Link>
        }
      />
    ) : (
      <EmptyState
        icon={MapPinned}
        title="No Departments Found"
        description="Try a Different Search or Branch."
      />
    )

  return (
    <div>
      <PageHeader
        title="Geo-fence"
        description="Department-wise Site Boundaries — See Which Sites Are Fenced and How Many Employees Each One Checks."
        actions={
          <Button variant={list.showMap ? 'default' : 'outline'} onClick={() => setShowMap(!list.showMap)}>
            <Map className="size-4" />
            {list.showMap ? 'Hide Map' : 'Show Map'}
          </Button>
        }
      />

      {list.isCompanyMissing ? (
        <EmptyState
          icon={Building}
          title="Company Not Found"
          description="This Company Isn't in Your Account Any More. Please Reselect a Company From the Top Bar."
        />
      ) : list.isError ? (
        <ScopedDataError
          error={list.error}
          fallback="Couldn't load department geo-fences."
          what="department geo-fences"
        />
      ) : (
        <>
          <GeoFenceOverviewHeader
            company={company}
            summary={summary}
            isLoading={list.isLoading}
            canCreate={canCreate}
            canUpdate={canUpdate}
            onDrawCompany={list.openCompanyEditor}
            onClearCompany={list.askClearCompany}
          />

          {list.showMap && (
            <Card className="mb-4">
              <CardContent className="p-4">
                <GeoFenceOverviewMap
                  className="h-[420px]"
                  base={company?.fence}
                  baseColor={COMPANY_FENCE_COLOR}
                  fences={mapFences}
                  highlightedId={highlightedId}
                  onSelect={setHighlightedId}
                  defaultCenter={DEFAULT_MAP_CENTER}
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Dashed Grey Outline: Company Fence. Coloured Shapes: Fenced Departments on This Page —
                  Click One to Highlight Its Row.
                </p>
              </CardContent>
            </Card>
          )}

          <Tabs value={list.tab} onValueChange={list.setTab} className="mb-3">
            <TabsList>
              {FENCE_TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {badge(t.value) !== null && (
                    <span className="ml-1.5 rounded-full bg-background px-1.5 text-xs tabular-nums">
                      {badge(t.value)}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          <DataTable
            columns={columns}
            data={rows}
            isLoading={list.isLoading}
            itemName="departments"
            pageSizeOptions={GEO_FENCE_PAGE_SIZE_OPTIONS}
            serverPagination
            limit={list.limit}
            offset={list.offset}
            total={list.total}
            onPaginationChange={list.onPaginationChange}
            toolbar={
              <FilterBar
                search={{
                  value: list.search,
                  onChange: list.setSearch,
                  placeholder: 'Search Department Name or Code…',
                }}
                facets={[
                  {
                    key: 'branch',
                    label: 'Branch',
                    icon: Building,
                    value: list.branchId === null ? '' : String(list.branchId),
                    onChange: list.setBranchFilter,
                    options: [{ label: 'All Branches', value: '' }, ...list.branchSelect.options],
                    searchable: true,
                    clearValue: '',
                    onScrollEnd: list.branchSelect.onScrollEnd,
                    onSearchChange: list.branchSelect.onSearchChange,
                    loading: list.branchSelect.loading,
                  },
                ]}
                onReset={list.resetFilters}
              />
            }
            emptyState={emptyState}
          />
        </>
      )}

      <GeoFenceViewDialog
        department={list.viewing}
        onClose={() => setViewing(null)}
        companyFence={company?.fence}
        onEdit={canUpdate ? list.editFromViewer : undefined}
      />

      <GeoFenceEditorDialog
        target={list.editing}
        onClose={() => list.setEditing(null)}
        companyFence={company?.fence}
      />

      <ConfirmDialog
        open={list.pendingClear !== null}
        onOpenChange={(open) => !open && list.setPendingClear(null)}
        variant="destructive"
        icon={MapPinOff}
        title="Clear Geo-fence?"
        description={
          list.pendingClear
            ? list.pendingClear.departmentId === null
              ? `The company fence of "${list.pendingClear.name}" will be removed.`
              : `The fence of "${list.pendingClear.name}" will be removed. Its employees with geo-fence ON will no longer be checked against a department boundary.`
            : undefined
        }
        confirmLabel="Clear"
        cancelLabel="Cancel"
        loading={list.isClearing}
        keepOpenOnConfirm
        onConfirm={list.confirmClear}
      />
    </div>
  )
}
