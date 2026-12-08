import { AlertTriangle, KeyRound, Link2, Loader2, MousePointerClick, ShieldOff, Smartphone } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { PermissionNodeRow } from '@/features/administration/role'
import { getApiErrorMessage } from '@/lib/api-error'
import type { useEmployeePermissionForm } from '../hooks/use-employee-permission-form'

interface EmployeePermissionPanelProps {
  form: ReturnType<typeof useEmployeePermissionForm>
  selectedCount: number
}

/**
 * The employee-app checkboxes and the Save. Drawn from the catalog exactly as
 * it comes back — a screen the plan doesn't include is absent, not disabled.
 */
export function EmployeePermissionPanel({ form, selectedCount }: EmployeePermissionPanelProps) {
  const readOnly = !form.canUpdate || !form.hasSelection

  return (
    <div className="flex flex-col rounded-xl border border-border/60 bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 p-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Smartphone className="size-4 text-primary" />
            Employee App Permissions
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {form.hasSelection
              ? `Applies to ${selectedCount} selected employee${selectedCount === 1 ? '' : 's'}.`
              : 'Select employees on the left to set what they can use.'}
          </p>
        </div>
        {!form.isLoading && !form.isCatalogEmpty && (
          <Badge variant="default" className="gap-1.5">
            <KeyRound className="size-3.5" />
            {form.selectedCount} / {form.totalCodes}
          </Badge>
        )}
      </div>

      <div className="flex-1 space-y-3 p-4">
        {form.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : form.isError ? (
          <p className="py-6 text-center text-sm text-destructive">
            {getApiErrorMessage(form.loadError, "Couldn't load the employee app permissions.")}
          </p>
        ) : form.isCatalogEmpty ? (
          <EmptyState
            icon={ShieldOff}
            title="No Employee App Screens"
            description="Your Subscription Doesn't Include Any Employee App Screens Yet."
          />
        ) : !form.hasSelection ? (
          <EmptyState
            icon={MousePointerClick}
            title="No Employees Selected"
            description="Pick One or More Employees to See and Change What They Can Use in the App."
          />
        ) : (
          <>
            {form.prefillMode === 'mixed' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2.5 text-xs text-warning">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p className="text-pretty">
                  Selected employees have different permissions. Saving will give all of
                  them the same set.
                </p>
              </div>
            )}

            {form.appSwitchOff && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive">
                <ShieldOff className="mt-0.5 size-4 shrink-0" />
                <p className="text-pretty">
                  <span className="font-medium">Employee App is off.</span> These employees
                  will see nothing in the app, whatever else is ticked.
                </p>
              </div>
            )}

            <div className="flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs text-muted-foreground">
              <Link2 className="mt-0.5 size-4 shrink-0 text-primary" />
              <p className="text-pretty">
                Some permissions are linked: ticking one also ticks what it needs, and
                clearing one clears what needed it. Changes apply on the employee's next
                request.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={readOnly}
                onClick={form.resetToPlan}
              >
                Reset to Default
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={readOnly}
                onClick={form.clearAll}
              >
                Clear
              </Button>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
              {form.modules.map((module) => (
                <div key={module.key} className="divide-y divide-border">
                  {/* The module's own boxes — here, the app's master switch —
                      as a row of their own, counting only themselves. */}
                  {module.actions.length > 0 && (
                    <PermissionNodeRow
                      node={{
                        ...module,
                        children: [],
                        permissions: module.actions.map((action) => action.permission),
                      }}
                      depth={0}
                      disabled={readOnly}
                      selected={form.selected}
                      locked={form.locked}
                      expandedKeys={form.expandedKeys}
                      stateOf={form.stateOf}
                      countOf={form.countOf}
                      requiredByLabel={form.requiredByLabel}
                      onToggleNode={form.onToggleNode}
                      onToggleCode={form.onToggleCode}
                      onToggleExpanded={form.toggleExpanded}
                      className="bg-primary/4"
                    />
                  )}
                  {module.children.map((child) => (
                    <PermissionNodeRow
                      key={child.key}
                      node={child}
                      depth={1}
                      disabled={readOnly}
                      selected={form.selected}
                      locked={form.locked}
                      expandedKeys={form.expandedKeys}
                      stateOf={form.stateOf}
                      countOf={form.countOf}
                      requiredByLabel={form.requiredByLabel}
                      onToggleNode={form.onToggleNode}
                      onToggleCode={form.onToggleCode}
                      onToggleExpanded={form.toggleExpanded}
                    />
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Save only with `employees:update` — the API refuses it otherwise. */}
      {form.canUpdate && form.hasSelection && !form.isCatalogEmpty && !form.isLoading && (
        <div className="flex items-center justify-between gap-3 border-t border-border/60 p-4">
          <p className="text-xs text-muted-foreground">
            {form.isDirty ? 'Unsaved changes.' : 'No changes yet.'}
          </p>
          <Button type="button" onClick={form.onSubmit} disabled={form.isPending}>
            {form.isPending && <Loader2 className="animate-spin" />}
            Save for {selectedCount} Employee{selectedCount === 1 ? '' : 's'}
          </Button>
        </div>
      )}
    </div>
  )
}
