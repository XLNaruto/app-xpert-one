import { useMemo } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Briefcase, Building, Building2, CheckCheck, Loader2, UsersRound, X } from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { EmptyState } from '@/components/common/empty-state'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { DataTable, rowNumber } from '@/components/data-table'
import { Forbidden } from '@/features/error'
import { CompanyRequired, ScopedDataError } from '@/features/company'
import { EMPLOYEE_PERMISSION_PAGE_SIZES, MAX_EMPLOYEES_PER_SAVE } from '../constants'
import { useEmployeePermissionList } from '../hooks/use-employee-permission-list'
import { useEmployeePermissionForm } from '../hooks/use-employee-permission-form'
import {
  PermissionAccessCell,
  PermissionEmployeeCell,
  PermissionPlacementCell,
} from '../components/permission-employee-cells'
import { EmployeePermissionPanel } from '../components/employee-permission-panel'
import type { PermissionEmployee } from '../types'

/**
 * Employee Permissions — the owner picks employees and chooses which
 * employee-app screens they may use.
 *
 * Every employee holds the whole employee-app part of the plan by default; this
 * screen only takes screens AWAY, and can never give more than the plan has.
 * Company → department → designation narrow the picker (the last two optional),
 * the selection spans pages and filters, and the panel on the right saves one
 * set for everyone selected.
 */
export function EmployeePermissionListPage() {
  const list = useEmployeePermissionList()
  const form = useEmployeePermissionForm({
    companyId: list.companyId,
    employees: list.selectedEmployees,
    onSaved: list.applySaved,
    onEmployeesGone: list.deselect,
  })

  const { pageSelected, pagePartlySelected, togglePage, selected, toggleRow } = list
  const pageRowCount = list.rows.length

  const columns = useMemo<ColumnDef<PermissionEmployee>[]>(
    () => [
      {
        id: 'select',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap' },
        header: () => (
          <Checkbox
            checked={pageSelected}
            indeterminate={pagePartlySelected}
            onChange={togglePage}
            disabled={pageRowCount === 0}
            aria-label="Select every employee on this page"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selected.has(row.original.id)}
            onChange={() => toggleRow(row.original)}
            aria-label={`Select ${row.original.name}`}
          />
        ),
      },
      {
        id: 'serial',
        header: 'Sr No.',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap text-center text-muted-foreground' },
        cell: ({ row, table }) => (
          <span className="text-sm tabular-nums text-muted-foreground">
            {rowNumber(row, table)}
          </span>
        ),
      },
      {
        id: 'employee',
        header: 'Employee',
        enableSorting: false,
        meta: { className: 'min-w-52' },
        cell: ({ row }) => <PermissionEmployeeCell employee={row.original} />,
      },
      {
        id: 'placement',
        header: 'Designation',
        enableSorting: false,
        cell: ({ row }) => <PermissionPlacementCell employee={row.original} />,
      },
      {
        id: 'access',
        header: 'App Access',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => <PermissionAccessCell employee={row.original} />,
      },
    ],
    [pageSelected, pagePartlySelected, togglePage, pageRowCount, selected, toggleRow],
  )

  if (list.isForbidden) {
    return <Forbidden description={list.forbiddenMessage} />
  }

  if (list.companyId == null && !list.isCompaniesLoading) {
    return (
      <div>
        <PageHeader title="Employee Permissions" />
        <CompanyRequired what="employee permissions" />
      </div>
    )
  }

  const overCap = list.selectedCount > MAX_EMPLOYEES_PER_SAVE

  return (
    <div>
      <PageHeader
        title="Employee Permissions"
        description="Choose Which Employee App Screens Each Employee Can Use. Everyone Gets the Full Plan Unless You Take Something Away."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)] xl:items-start">
        {/* ── Who ── */}
        <div className="min-w-0 space-y-3">
          <div className="grid gap-3 rounded-xl border border-border/60 bg-card p-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">Company</label>
              <Combobox
                className="w-full"
                icon={Building2}
                options={list.companyOptions}
                value={list.companyId != null ? String(list.companyId) : ''}
                onChange={(value) => value && list.setCompanyId(Number(value))}
                placeholder="Select Company"
                loading={list.isCompaniesLoading}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Department
              </label>
              <Combobox
                className="w-full"
                icon={Building}
                {...list.departments}
                value={list.departmentId != null ? String(list.departmentId) : ''}
                onChange={(value) => list.setDepartmentId(value ? Number(value) : null)}
                placeholder={list.hasNoDepartments ? 'No Departments' : 'All Departments'}
                disabled={list.hasNoDepartments}
                clearable
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Designation
              </label>
              <Combobox
                className="w-full"
                icon={Briefcase}
                options={list.designationOptions}
                value={list.designationId != null ? String(list.designationId) : ''}
                onChange={(value) => list.setDesignationId(value ? Number(value) : null)}
                placeholder="All Designations"
                loading={list.isDesignationsLoading}
                clearable
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2">
            <p className="flex items-center gap-2 text-sm">
              <UsersRound className="size-4 text-primary" />
              <span className="font-medium text-foreground">{list.selectedCount}</span>
              <span className="text-muted-foreground">
                selected{list.total > 0 ? ` · ${list.total} matching` : ''}
              </span>
              {overCap && (
                <span className="text-xs text-destructive">
                  (max {MAX_EMPLOYEES_PER_SAVE} per save)
                </span>
              )}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={list.selectAllMatching}
                disabled={list.total === 0 || list.isSelectingAll || list.tooManyToSelect}
                title={
                  list.tooManyToSelect
                    ? `More than ${MAX_EMPLOYEES_PER_SAVE} employees match — narrow by department or designation first.`
                    : undefined
                }
              >
                {list.isSelectingAll ? <Loader2 className="animate-spin" /> : <CheckCheck />}
                Select All{list.total > 0 ? ` ${list.total}` : ''}
              </Button>
              {list.selectedCount > 0 && (
                <Button type="button" variant="ghost" size="sm" onClick={list.clearSelection}>
                  <X />
                  Clear
                </Button>
              )}
            </div>
          </div>

          {list.isError ? (
            <ScopedDataError
              error={list.error}
              fallback="Couldn't load employees."
              what="employees"
            />
          ) : (
            <DataTable
              columns={columns}
              data={list.rows}
              isLoading={list.isLoading}
              itemName="employees"
              pageSizeOptions={EMPLOYEE_PERMISSION_PAGE_SIZES}
              serverPagination
              limit={list.limit}
              offset={list.offset}
              total={list.total}
              onPaginationChange={list.onPaginationChange}
              searchValue={list.search}
              onSearchChange={list.setSearch}
              searchPlaceholder="Search by name or code…"
              emptyState={
                <EmptyState
                  icon={UsersRound}
                  title="No Employees Found"
                  description="No Employee Currently Working Here Matches These Filters."
                />
              }
            />
          )}
        </div>

        {/* ── What ── */}
        <div className="min-w-0 xl:sticky xl:top-4">
          <EmployeePermissionPanel form={form} selectedCount={list.selectedCount} />
        </div>
      </div>
    </div>
  )
}
