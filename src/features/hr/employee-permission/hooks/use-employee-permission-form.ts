import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-error'
import {
  PERMISSIONS,
  useResourceAccess,
  type Permission,
  type PermissionModule,
} from '@/features/permissions'
import {
  buildPermissionIndex,
  countSelectedIn,
  describeCodes,
  lockedCodes,
  missingRequirements,
  nodeState,
  orderCodes,
  selectCodes,
  toggleCode,
  toggleNode,
  deselectCodes,
  type NodeState,
} from '@/features/administration/role'
import {
  useEmployeePermissionCatalog,
  useRefreshEmployeePermissions,
} from '../api/use-employee-permissions'
import { useSaveEmployeePermissions } from '../api/use-employee-permission-mutations'
import { EmployeePermissionSaveError } from '../api/employee-permission-api'
import {
  EMPLOYEE_APP_SWITCH,
  EMPTY_EMPLOYEE_PERMISSION_FORM,
  MAX_EMPLOYEES_PER_SAVE,
} from '../constants'
import {
  employeePermissionSchema,
  type EmployeePermissionFormValues,
} from '../schemas'
import { resolvePrefill } from '../lib/employee-permission-mappers'
import type { EmployeePermissionSaveResult, PermissionEmployee } from '../types'

interface UseEmployeePermissionFormArgs {
  companyId: number | null
  /** Who the save applies to — the list hook's selection. */
  employees: PermissionEmployee[]
  /** A save went through — fold the result back onto the selection. */
  onSaved: (result: EmployeePermissionSaveResult) => void
  /** The server named employees no longer working in the company. */
  onEmployeesGone: (ids: number[]) => void
}

/**
 * The right half of Employee Permissions: the employee-app checkboxes and the
 * save.
 *
 * **What an employee holds = plan − what was removed from them.** The catalog
 * is the plan, already cut to what the subscription includes; the ticked set is
 * what every selected employee will KEEP. A save sends that set, and the server
 * stores the difference as their removals — replacing, not merging, whatever
 * was removed before.
 *
 * **The boxes are pre-filled from the selection.** One employee, or several
 * with the same set: exactly that set. Several that differ: everything ticked
 * (the plan default), with a note that saving levels them all to one set. Any
 * change to who is selected re-seeds the boxes.
 *
 * **`requires` is kept closed while ticking**, through the same engine the role
 * builder uses — the API rejects an open closure with a 400 rather than
 * repairing it.
 */
export function useEmployeePermissionForm({
  companyId,
  employees,
  onSaved,
  onEmployeesGone,
}: UseEmployeePermissionFormArgs) {
  const catalog = useEmployeePermissionCatalog()
  const refresh = useRefreshEmployeePermissions()
  const save = useSaveEmployeePermissions()

  /** The screen is `employees:read`; only `employees:update` may save. */
  const { canUpdate } = useResourceAccess(PERMISSIONS.employees)

  const form = useForm<EmployeePermissionFormValues>({
    resolver: zodResolver(employeePermissionSchema),
    defaultValues: EMPTY_EMPLOYEE_PERMISSION_FORM,
  })
  const { control, setValue, reset, handleSubmit } = form

  const modules: PermissionModule[] = useMemo(
    () => catalog.data?.modules ?? [],
    [catalog.data],
  )
  const planCodes = useMemo(() => catalog.data?.permissionCodes ?? [], [catalog.data])
  const index = useMemo(() => buildPermissionIndex(modules), [modules])

  /* ── Pre-fill ── */

  /**
   * Keyed on who is selected AND what each of them holds, so a save folded back
   * onto the selection re-seeds the boxes to what was stored — and the form is
   * clean again.
   */
  const selectionKey = useMemo(
    () =>
      employees
        .map((employee) => `${employee.id}:${[...employee.permissions].sort().join(',')}`)
        .sort()
        .join('|'),
    [employees],
  )

  const prefill = useMemo(
    () => resolvePrefill(employees, planCodes),
    // `employees` is read through its key: a fresh array with the same people
    // and sets must not wipe what the owner has ticked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectionKey, planCodes],
  )

  useEffect(() => {
    reset({ permissions: prefill.permissions })
  }, [prefill, reset])

  /* ── Selection of codes ── */

  const permissions = useWatch({ control, name: 'permissions' }) ?? []
  const codesKey = permissions.join('\0')
  const selected = useMemo(
    () => new Set<Permission>(codesKey ? codesKey.split('\0') : []),
    [codesKey],
  )
  const locked = useMemo(() => lockedCodes(selected, index), [selected, index])

  const totalCodes = index.allCodes.length
  const selectedCount = useMemo(
    () => index.allCodes.reduce((sum, code) => (selected.has(code) ? sum + 1 : sum), 0),
    [index, selected],
  )

  const commit = (next: Set<Permission>) =>
    setValue('permissions', orderCodes(next, index), {
      shouldDirty: true,
      shouldValidate: true,
    })

  const onToggleCode = (code: Permission) => commit(toggleCode(selected, code, index))
  const onToggleNode = (node: PermissionModule) => commit(toggleNode(selected, node, index))

  /** "Reset to default" — the full plan, which is what an untouched employee holds. */
  const resetToPlan = () => commit(selectCodes(new Set(), index.allCodes, index))
  const clearAll = () => commit(deselectCodes(selected, index.allCodes, index))

  /* ── Tree expansion — everything open: the employee catalog is small. ── */

  const expandableKeys = useMemo(
    () =>
      [...index.nodeByKey.values()]
        .filter((flat) => flat.node.children.length > 0)
        .map((flat) => flat.node.key),
    [index],
  )
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(new Set())
  const expandedKeys = useMemo(
    () => new Set(expandableKeys.filter((key) => !collapsedKeys.has(key))),
    [expandableKeys, collapsedKeys],
  )
  const toggleExpanded = (key: string) =>
    setCollapsedKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const stateOf = (node: PermissionModule): NodeState => nodeState(selected, node)
  const countOf = (node: PermissionModule) => countSelectedIn(selected, node)

  /** Hover text on a locked pill — what else goes if it is cleared. */
  const requiredByLabel = (code: Permission): string | undefined => {
    if (!locked.has(code)) return undefined
    const holders = [...selected].filter(
      (other) =>
        other !== code &&
        (index.requiresByCode.get(other) ?? []).includes(code) &&
        !(index.requiresByCode.get(code) ?? []).includes(other),
    )
    const names = describeCodes(holders, index)
    return names.length
      ? `Needed by ${names.join(', ')} — clearing this clears ${names.length === 1 ? 'it' : 'them'} too.`
      : undefined
  }

  /* ── Save ── */

  const handleSaveError = (error: unknown, sent: readonly Permission[]) => {
    if (error instanceof EmployeePermissionSaveError) {
      if (error.employeeIds.length) {
        onEmployeesGone(error.employeeIds)
        void refresh.employees()
        const n = error.employeeIds.length
        toast.error(
          `${n} Selected Employee${n === 1 ? ' No Longer Works' : 's No Longer Work'} in This Company. ${n === 1 ? 'They Were' : 'They Were All'} Removed From the Selection — Review and Save Again.`,
        )
        return
      }

      if (error.permissionCodes.length) {
        const sentSet = new Set(sent)
        // Codes we SENT but were refused are outside the plan: it changed while
        // the screen was open. Codes we did NOT send are ones a ticked box
        // `requires` — tick them.
        const missing = error.permissionCodes.filter((code) => !sentSet.has(code))
        if (missing.length) {
          commit(selectCodes(selected, missing, index))
          toast.info(
            `Ticked ${describeCodes(missing, index).join(', ')} — the Selection Needs ${missing.length === 1 ? 'It' : 'Them'}. Review and Save Again.`,
          )
        } else {
          void refresh.catalog()
          toast.error(
            'Your Plan Changed While This Screen Was Open. The Permission List Has Been Reloaded — Review and Save Again.',
          )
        }
        return
      }
    }
    toast.error(getApiErrorMessage(error, "Couldn't save employee permissions."))
  }

  const onSubmit = handleSubmit((values) => {
    if (companyId == null || employees.length === 0) return
    if (employees.length > MAX_EMPLOYEES_PER_SAVE) {
      toast.error(
        `One Save Can Cover at Most ${MAX_EMPLOYEES_PER_SAVE} Employees. Narrow the Selection and Save in Batches.`,
      )
      return
    }

    // The closure is kept as the user ticks; this catches a seeded set that
    // predates a catalog change.
    const current = new Set(values.permissions)
    const missing = missingRequirements(current, index)
    if (missing.length) {
      commit(selectCodes(current, missing, index))
      toast.info(
        `Added ${missing.length} Permission${missing.length === 1 ? '' : 's'} the Selection Needs to Work. Review and Save Again.`,
      )
      return
    }

    const sent = orderCodes(current, index)
    save.mutate(
      { companyId, employeeIds: employees.map((employee) => employee.id), permissions: sent },
      {
        onSuccess: (result) => {
          onSaved(result)
          const n = result.employeeIds.length
          toast.success(`Permissions Saved for ${n} Employee${n === 1 ? '' : 's'}.`)
        },
        onError: (error) => handleSaveError(error, sent),
      },
    )
  })

  return {
    form,
    onSubmit,
    canUpdate,
    isPending: save.isPending,
    isDirty: form.formState.isDirty,

    /* Catalog */
    modules,
    isLoading: catalog.isLoading,
    isError: catalog.isError,
    loadError: catalog.error,
    isCatalogEmpty: catalog.isSuccess && modules.length === 0,

    /* Pre-fill */
    prefillMode: prefill.mode,
    hasSelection: employees.length > 0,

    /* Checkboxes */
    selected,
    locked,
    selectedCount,
    totalCodes,
    /** The employee-app master switch is off — the app will show nothing. */
    appSwitchOff: index.actionsByCode.has(EMPLOYEE_APP_SWITCH) && !selected.has(EMPLOYEE_APP_SWITCH),
    expandedKeys,
    toggleExpanded,
    stateOf,
    countOf,
    requiredByLabel,
    onToggleCode,
    onToggleNode,
    resetToPlan,
    clearAll,
  }
}
