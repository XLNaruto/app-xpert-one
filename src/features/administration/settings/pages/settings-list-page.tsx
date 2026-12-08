import { useMemo, useState } from 'react'
import { Controller } from 'react-hook-form'
import type { ColumnDef } from '@tanstack/react-table'
import {
  ArrowRight,
  Building2,
  CalendarClock,
  ClipboardCheck,
  FolderKanban,
  History,
  ImageOff,
  Info,
  ListFilter,
  Pencil,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react'
import { PageHeader } from '@/components/common/page-header'
import { FormSection } from '@/components/common/form-section'
import { ConfirmDialog } from '@/components/common/confirm-dialog'
import { EmptyState } from '@/components/common/empty-state'
import { FilterBar } from '@/components/common/filter-bar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DataTable } from '@/components/data-table'
import { Forbidden } from '@/features/error'
import { CompanyRequired, ScopedDataError } from '@/features/company'
import {
  RETENTION_SOURCE_META,
  SETTING_CHANGE_STATUS_FILTERS,
  SETTING_CHANGE_STATUS_META,
  SETTING_KEY_FILTERS,
  SETTING_KEY_LABELS,
} from '../constants'
import { useCompanySettingsForm } from '../hooks/use-company-settings-form'
import { useSettingChangeHistory } from '../hooks/use-setting-change-history'
import { useSettingChangeWithdraw } from '../hooks/use-setting-change-withdraw'
import { useImageRetention } from '../hooks/use-image-retention'
import { SubmissionModePicker } from '../components/submission-mode-picker'
import { ScheduledChangeNotice } from '../components/scheduled-change-notice'
import { EffectiveFromField } from '../components/effective-from-field'
import { RetentionPeriodFields } from '../components/retention-period-fields'
import { CompanyRetentionDialog } from '../components/company-retention-dialog'
import { submissionModeLabel } from '../lib/company-settings-mappers'
import { formatIst } from '../lib/ist'
import { formatKeepFromDate, formatRetentionPeriod } from '../lib/image-retention'
import type { CompanyImageRetention, SettingChange, SettingChangeHistoryItem } from '../types'

type SettingsTab = 'settings' | 'history' | 'retention'

/**
 * Administration → Settings — the active company's behaviour switches. Today
 * that's how SOP and project tasks are handed in: timed (Start / Stop, then
 * submit) or direct. A change is BOOKED for an effective date at least 7 days
 * ahead; the History tab lists every booking and what became of it.
 */
export function SettingsListPage() {
  const settings = useCompanySettingsForm()
  const withdraw = useSettingChangeWithdraw()
  const [tab, setTab] = useState<SettingsTab>('settings')
  const { control } = settings.form
  const scheduled = settings.settings?.scheduled ?? {}
  const busy = settings.isSaving || withdraw.isWithdrawing

  if (settings.isForbidden) return <Forbidden description={settings.forbiddenMessage} />

  // Shown in the header and again under the form, so Save is in reach either way.
  const saveActions = settings.canUpdate && settings.companyId !== null && (
    <div className="flex items-center gap-2">
      {settings.isDirty && (
        <Button variant="outline" onClick={settings.discard} disabled={busy}>
          Discard Changes
        </Button>
      )}
      <Button
        onClick={settings.onSubmit}
        disabled={!settings.isDirty || !!settings.effectiveError || busy}
      >
        {settings.isSaving ? 'Scheduling…' : 'Schedule Change'}
      </Button>
    </div>
  )

  return (
    <div>
      <PageHeader
        title="Settings"
        description="How This Company's Employees Work — Changes Are Scheduled Ahead, Never Applied on the Spot."
        actions={tab === 'settings' && saveActions}
      />

      <Tabs value={tab} onValueChange={(v) => setTab(v as SettingsTab)}>
        <TabsList>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="retention">Image Retention</TabsTrigger>
        </TabsList>

        {/* Settings + History are the ACTIVE company's; Image Retention is the
            account's, so it opens even with no company picked. */}
        {settings.companyId === null ? (
          tab !== 'retention' && <CompanyRequired what="the company's settings" />
        ) : settings.isError ? (
          tab !== 'retention' && (
            <ScopedDataError
              error={settings.error}
              fallback="Couldn't load the settings."
              what="the settings"
            />
          )
        ) : (
          <>
            <TabsContent value="settings">
              <Card>
                <CardContent className="space-y-6 pt-6">
                  {settings.canUpdate && (
                    <section>
                      <FormSection
                        icon={CalendarClock}
                        title="When It Takes Effect"
                        description="Nothing Changes Until This Date and Time"
                        className="mt-0"
                      />
                      <div className="mt-4 max-w-xl">
                        {settings.isLoading ? (
                          <Skeleton className="h-9 w-full" />
                        ) : (
                          <EffectiveFromField
                            control={control}
                            earliest={settings.earliestEffectiveFrom}
                            error={settings.effectiveError}
                            disabled={busy}
                          />
                        )}
                      </div>
                    </section>
                  )}

                  <section>
                    <FormSection
                      icon={ClipboardCheck}
                      title="SOP Task Submission"
                      description="How Employees Hand In Their Daily SOP Tasks"
                      // First in the card when the effective-from section is hidden.
                      className={settings.canUpdate ? undefined : 'mt-0'}
                    />
                    <div className="mt-4">
                      {settings.isLoading ? (
                        <Skeleton className="h-20 w-full" />
                      ) : (
                        <>
                          <Controller
                            control={control}
                            name="sopTaskSubmission"
                            render={({ field }) => (
                              <SubmissionModePicker
                                name="SOP task submission"
                                value={field.value}
                                onChange={field.onChange}
                                disabled={!settings.canUpdate || busy}
                              />
                            )}
                          />
                          {scheduled.sop_task_submission && (
                            <ScheduledChangeNotice
                              change={scheduled.sop_task_submission}
                              onWithdraw={
                                settings.canUpdate
                                  ? () => withdraw.request(scheduled.sop_task_submission!)
                                  : undefined
                              }
                              disabled={busy}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </section>

                  <section>
                    <FormSection
                      icon={FolderKanban}
                      title="Project Task Submission"
                      description="How Employees Record Progress and Hand In Project Tasks"
                    />
                    <div className="mt-4">
                      {settings.isLoading ? (
                        <Skeleton className="h-20 w-full" />
                      ) : (
                        <>
                          <Controller
                            control={control}
                            name="projectTaskSubmission"
                            render={({ field }) => (
                              <SubmissionModePicker
                                name="Project task submission"
                                value={field.value}
                                onChange={field.onChange}
                                disabled={!settings.canUpdate || busy}
                              />
                            )}
                          />
                          {scheduled.project_task_submission && (
                            <ScheduledChangeNotice
                              change={scheduled.project_task_submission}
                              onWithdraw={
                                settings.canUpdate
                                  ? () => withdraw.request(scheduled.project_task_submission!)
                                  : undefined
                              }
                              disabled={busy}
                            />
                          )}
                        </>
                      )}
                    </div>
                  </section>

                  <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
                    <p className="flex items-start gap-2 text-xs text-muted-foreground">
                      <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
                      <span>
                        <strong className="font-medium text-foreground">
                          Changes are scheduled, not applied right away.
                        </strong>{' '}
                        A change takes effect at the date and time you pick — at least 7 days
                        ahead, counting today. At that moment, switching to direct submission
                        stops every running clock, and the time worked up to then is kept.
                        After that, Start is refused and employees submit their tasks directly.
                        Proof, note and approval rules stay as they are.
                      </span>
                    </p>
                  </div>

                  {!settings.canUpdate && (
                    <p className="text-xs text-muted-foreground">
                      You can view these settings but not change them.
                    </p>
                  )}

                  {saveActions && (
                    <div className="flex justify-end border-t border-border pt-4">{saveActions}</div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="history">
              <SettingsHistoryTab
                onWithdraw={settings.canUpdate ? withdraw.request : undefined}
                withdrawing={withdraw.isWithdrawing}
              />
            </TabsContent>
          </>
        )}

        <TabsContent value="retention">
          <ImageRetentionTab />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={withdraw.pending !== null}
        onOpenChange={(open) => !open && withdraw.cancel()}
        variant="destructive"
        icon={CalendarClock}
        title="Withdraw Scheduled Change?"
        description={
          withdraw.pending
            ? `${SETTING_KEY_LABELS[withdraw.pending.settingKey]} will stay ${submissionModeLabel(
                withdraw.pending.previousValue,
              )} instead of changing to ${submissionModeLabel(
                withdraw.pending.value,
              )} on ${formatIst(withdraw.pending.effectiveFrom)}.`
            : undefined
        }
        confirmLabel="Withdraw"
        cancelLabel="Cancel"
        loading={withdraw.isWithdrawing}
        keepOpenOnConfirm
        onConfirm={withdraw.confirm}
      />
    </div>
  )
}

/** The History tab — every booked change, newest effective date first. */
function SettingsHistoryTab({
  onWithdraw,
  withdrawing,
}: {
  /** Omitted when the user can't withdraw. */
  onWithdraw?: (change: SettingChange) => void
  withdrawing: boolean
}) {
  const history = useSettingChangeHistory()

  // The endpoint has a fixed order and no `sort`, so no column is sortable.
  const columns = useMemo<ColumnDef<SettingChangeHistoryItem>[]>(
    () => [
      {
        id: 'serial',
        header: 'Sr No.',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap text-center text-muted-foreground' },
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.index + 1}</span>
        ),
      },
      ...(onWithdraw
        ? ([
            {
              id: 'actions',
              header: () => <span className="text-xs font-medium uppercase">Actions</span>,
              enableSorting: false,
              meta: { className: 'w-px whitespace-nowrap' },
              cell: ({ row }) =>
                row.original.status === 'SCHEDULED' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={withdrawing}
                    onClick={() => onWithdraw(row.original)}
                  >
                    Withdraw
                  </Button>
                ) : (
                  <span className="text-muted-foreground">N/A</span>
                ),
            },
          ] satisfies ColumnDef<SettingChangeHistoryItem>[])
        : []),
      {
        id: 'setting_key',
        header: 'Setting',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-medium text-foreground">
            {SETTING_KEY_LABELS[row.original.settingKey]}
          </span>
        ),
      },
      {
        id: 'change',
        header: 'Change',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 text-sm">
            <span className="text-muted-foreground">
              {submissionModeLabel(row.original.previousValue)}
            </span>
            <ArrowRight className="size-3.5 text-muted-foreground" />
            <span className="font-medium text-foreground">
              {submissionModeLabel(row.original.value)}
            </span>
          </span>
        ),
      },
      {
        // For an APPLIED row this is the moment it took effect — `applied_at`
        // is only when the server recorded it.
        id: 'effective_from',
        header: 'Effective',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => formatIst(row.original.effectiveFrom),
      },
      {
        id: 'status',
        header: 'Status',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => {
          const meta = SETTING_CHANGE_STATUS_META[row.original.status]
          return (
            <Badge variant={meta.variant} className={meta.className}>
              {meta.label}
            </Badge>
          )
        },
      },
      {
        id: 'created_by_name',
        header: 'Changed By',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => row.original.createdByName ?? 'N/A',
      },
      {
        id: 'created_at',
        header: 'Changed On',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => formatIst(row.original.createdAt),
      },
    ],
    [onWithdraw, withdrawing],
  )

  if (history.isError) {
    return (
      <ScopedDataError
        error={history.error}
        fallback="Couldn't load the settings history."
        what="the settings history"
      />
    )
  }

  return (
    <DataTable
      columns={columns}
      data={history.rows}
      isLoading={history.isLoading}
      itemName="changes"
      pageSizeOptions={[5, 10, 25, 50]}
      serverPagination
      limit={history.limit}
      offset={history.offset}
      total={history.total}
      onPaginationChange={history.onPaginationChange}
      toolbar={
        <FilterBar
          search={{ value: history.search, onChange: history.setSearch, placeholder: 'Search…' }}
          facets={[
            {
              key: 'setting_key',
              label: 'Setting',
              icon: ListFilter,
              value: history.settingKeyFilter,
              onChange: history.changeSettingKeyFilter,
              options: SETTING_KEY_FILTERS,
              clearValue: '',
            },
            {
              key: 'status',
              label: 'Status',
              icon: ListFilter,
              value: history.statusFilter,
              onChange: history.changeStatusFilter,
              options: SETTING_CHANGE_STATUS_FILTERS,
              clearValue: '',
            },
          ]}
          onReset={history.resetFilters}
        />
      }
      emptyState={
        history.search.trim() ? (
          <EmptyState
            icon={History}
            title="No Matching Changes"
            description="Try a Different Search Term."
          />
        ) : (
          <EmptyState
            icon={History}
            title="No Changes Yet"
            description="Every Change You Schedule Is Listed Here, with What Became of It."
          />
        )
      }
    />
  )
}

/**
 * The Image Retention tab — how long each punch selfie is kept before the
 * nightly 02:30 IST job deletes it. The account default sits on top; the
 * companies table shows what applies to each and where it came from.
 */
function ImageRetentionTab() {
  const retention = useImageRetention()
  const { data, account, company, confirm, canUpdate } = retention
  const busy = account.isSaving || company.isSaving

  const columns = useMemo<ColumnDef<CompanyImageRetention>[]>(
    () => [
      {
        id: 'serial',
        header: 'Sr No.',
        enableSorting: false,
        meta: { className: 'w-px whitespace-nowrap text-center text-muted-foreground' },
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">{row.index + 1}</span>
        ),
      },
      ...(canUpdate
        ? ([
            {
              id: 'actions',
              header: () => <span className="text-xs font-medium uppercase">Actions</span>,
              enableSorting: false,
              meta: { className: 'w-px whitespace-nowrap' },
              cell: ({ row }) =>
                row.original.override ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => company.open(row.original)}
                    >
                      <Pencil className="size-3.5" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => company.reset(row.original)}
                    >
                      <RotateCcw className="size-3.5" />
                      Reset to Account Default
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => company.open(row.original)}
                  >
                    Set Custom
                  </Button>
                ),
            },
          ] satisfies ColumnDef<CompanyImageRetention>[])
        : []),
      {
        id: 'company_name',
        header: 'Company',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-medium text-foreground">{row.original.companyName}</span>
        ),
      },
      {
        id: 'effective',
        header: 'Retention',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => formatRetentionPeriod(row.original.effective),
      },
      {
        id: 'source',
        header: 'Source',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => {
          const meta = RETENTION_SOURCE_META[row.original.source]
          return <Badge variant={meta.variant}>{meta.label}</Badge>
        },
      },
      {
        id: 'keep_from_date',
        header: 'Images Kept From',
        enableSorting: false,
        meta: { className: 'whitespace-nowrap' },
        cell: ({ row }) => formatKeepFromDate(row.original.keepFromDate),
      },
    ],
    [canUpdate, busy, company],
  )

  if (retention.isForbidden) return <Forbidden description={retention.forbiddenMessage} />
  if (retention.isError) {
    return (
      <ScopedDataError
        error={retention.error}
        fallback="Couldn't load the image retention settings."
        what="the image retention settings"
      />
    )
  }

  const accountError = account.form.formState.errors.amount?.message
  const platformText = data ? formatRetentionPeriod(data.platformDefault) : ''

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-5 pt-6">
          <FormSection
            icon={ShieldCheck}
            title="Account Default"
            description="Applies to Every Company Without a Custom Period"
            className="mt-0"
          />

          {retention.isLoading || !data ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            <>
              <p className="text-sm">
                <span className="text-muted-foreground">Current: </span>
                <strong className="font-medium text-foreground">
                  {formatRetentionPeriod(data.accountEffective)}
                </strong>
                {data.accountDefault === null && (
                  <span className="text-muted-foreground"> (platform default)</span>
                )}
              </p>

              <div className="max-w-md">
                <RetentionPeriodFields
                  control={account.form.control}
                  error={accountError}
                  disabled={!account.canEdit || busy}
                  defaultLabel={`Use the Platform Default (${platformText})`}
                />
              </div>

              {!account.canEdit && (
                <p className="text-xs text-muted-foreground">
                  {canUpdate
                    ? "The account default covers companies you can't reach, so only someone with access to every company can change it."
                    : 'You can view these settings but not change them.'}
                </p>
              )}

              {account.canEdit && (
                <div className="flex justify-end gap-2 border-t border-border pt-4">
                  {account.isDirty && (
                    <Button variant="outline" onClick={account.discard} disabled={busy}>
                      Discard Changes
                    </Button>
                  )}
                  <Button onClick={account.submit} disabled={!account.isDirty || busy}>
                    {account.isSaving ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div className="rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5">
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            <strong className="font-medium text-foreground">
              Selfies older than this period are deleted automatically every night at 2:30 AM.
            </strong>{' '}
            Attendance records are not affected — only the image is removed. Shortening a
            period can't be undone: older images go that same night.
            {platformText && ` With nothing chosen, the platform default of ${platformText} applies.`}
          </span>
        </p>
      </div>

      <DataTable
        columns={columns}
        data={data?.companies ?? []}
        isLoading={retention.isLoading}
        itemName="companies"
        hidePagination
        toolbar={
          <FormSection
            icon={Building2}
            title="Companies"
            description="A Custom Period Replaces the Account Default for That Company Only"
            className="mt-0 w-full"
          />
        }
        emptyState={
          <EmptyState
            icon={ImageOff}
            title="No Companies"
            description="Companies You Can Access Are Listed Here."
          />
        }
      />

      <CompanyRetentionDialog
        company={company.editing}
        form={company.form}
        onClose={company.close}
        onSubmit={company.submit}
        saving={company.isSaving}
      />

      <ConfirmDialog
        open={confirm.pending !== null}
        onOpenChange={(open) => !open && confirm.cancel()}
        variant={confirm.pending?.destructive ? 'destructive' : 'default'}
        icon={confirm.pending?.destructive ? ImageOff : RotateCcw}
        title={confirm.pending?.title ?? ''}
        description={confirm.pending?.description}
        confirmLabel={confirm.pending?.confirmLabel}
        cancelLabel="Cancel"
        loading={confirm.isRunning}
        keepOpenOnConfirm
        onConfirm={confirm.run}
      >
        {!!confirm.pending?.affected.length && (
          <div className="mt-3 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <p className="font-medium text-foreground">Also applies to:</p>
            <ul className="mt-1 max-h-32 list-disc space-y-0.5 overflow-y-auto pl-4 text-muted-foreground">
              {confirm.pending.affected.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
