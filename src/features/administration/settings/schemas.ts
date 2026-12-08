import { z } from 'zod'
import { taskSubmissionModeSchema } from '@/features/office-task/common'

/** The switches a change can be booked against. */
export const settingKeySchema = z.enum(['sop_task_submission', 'project_task_submission'])

export type SettingKey = z.infer<typeof settingKeySchema>

/** Where a booked change is in its life — see `SETTING_CHANGE_STATUS_META`. */
export const settingChangeStatusSchema = z.enum([
  'SCHEDULED',
  'APPLIED',
  'CANCELLED',
  'SUPERSEDED',
])

export type SettingChangeStatus = z.infer<typeof settingChangeStatusSchema>

/** One booked change. Every timestamp is ISO-8601 UTC. */
export const settingChangeResponseSchema = z.object({
  id: z.number(),
  company_id: z.number(),
  setting_key: settingKeySchema,
  value: taskSubmissionModeSchema,
  previous_value: taskSubmissionModeSchema.nullable(),
  effective_from: z.string(),
  status: settingChangeStatusSchema,
  applied_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  cancelled_by: z.union([z.string(), z.number()]).nullable(),
})

/**
 * GET / PATCH /user/company-settings — both answer the company's full settings.
 * The two modes are the values IN FORCE now; `scheduled_changes` holds what's
 * booked (at most one per key), and `earliest_effective_from` is the soonest a
 * new change may take effect — the server works out the 7-day notice, not us.
 */
export const companySettingsResponseSchema = z.object({
  company_id: z.number(),
  sop_task_submission: taskSubmissionModeSchema,
  project_task_submission: taskSubmissionModeSchema,
  scheduled_changes: z.array(settingChangeResponseSchema).default([]),
  earliest_effective_from: z.string(),
})

export type CompanySettingsResponse = z.infer<typeof companySettingsResponseSchema>

/** GET /user/company-settings/changes — one history row, with its audit names. */
export const settingChangeHistoryItemSchema = settingChangeResponseSchema.extend({
  created_at: z.string().nullable().optional(),
  created_by_name: z.string().nullable().optional(),
})

export type SettingChangeHistoryItemResponse = z.infer<typeof settingChangeHistoryItemSchema>

export const settingChangesResponseSchema = z.object({
  items: z.array(settingChangeHistoryItemSchema),
  total: z.number(),
})

/**
 * The Settings form — one choice per kind of task, plus when the change takes
 * effect. `effectiveDate` / `effectiveTime` are an IST wall-clock date and time
 * (`yyyy-MM-dd`, `HH:mm`); the 7-day minimum is checked in the hook, since it
 * moves with the clock.
 */
export const companySettingsFormSchema = z.object({
  sopTaskSubmission: taskSubmissionModeSchema,
  projectTaskSubmission: taskSubmissionModeSchema,
  effectiveDate: z.string().min(1, 'Choose the Date the Change Takes Effect'),
  effectiveTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Choose the Time the Change Takes Effect'),
})

export type CompanySettingsFormValues = z.infer<typeof companySettingsFormSchema>

/**
 * PATCH /user/company-settings — `company_id`, when it takes effect (ISO with an
 * offset), and ONLY the keys the user changed. Sending a key's in-force value
 * would withdraw its booking, so untouched keys never travel.
 */
export interface CompanySettingsPayload {
  company_id: number
  effective_from: string
  sop_task_submission?: CompanySettingsFormValues['sopTaskSubmission']
  project_task_submission?: CompanySettingsFormValues['projectTaskSubmission']
}

/* ── Attendance Image Retention ─────────────────────────────────────────── */

/** How a retention period is counted. Each unit has its own maximum amount. */
export const retentionUnitSchema = z.enum(['WEEK', 'MONTH', 'YEAR'])

export type RetentionUnit = z.infer<typeof retentionUnitSchema>

/** Which level a company's effective period came from. */
export const retentionSourceSchema = z.enum(['COMPANY', 'ACCOUNT', 'PLATFORM'])

export type RetentionSource = z.infer<typeof retentionSourceSchema>

const retentionPeriodSchema = z.object({
  retention_amount: z.number(),
  retention_unit: retentionUnitSchema,
})

export type RetentionPeriodResponse = z.infer<typeof retentionPeriodSchema>

/** One company row — PUT …/companies/:id answers exactly this. */
export const companyImageRetentionSchema = z.object({
  company_id: z.number(),
  company_name: z.string(),
  override: retentionPeriodSchema.nullable(),
  effective: retentionPeriodSchema,
  source: retentionSourceSchema,
  keep_from_date: z.string(),
})

export type CompanyImageRetentionResponse = z.infer<typeof companyImageRetentionSchema>

/** GET / PUT /user/attendance-image-retention — both answer the whole screen. */
export const attendanceImageRetentionSchema = z.object({
  platform_default: retentionPeriodSchema,
  account_default: retentionPeriodSchema.nullable(),
  account_effective: retentionPeriodSchema,
  can_update_account_default: z.boolean(),
  companies: z.array(companyImageRetentionSchema).default([]),
})

export type AttendanceImageRetentionResponse = z.infer<typeof attendanceImageRetentionSchema>

/**
 * A retention editor — the account default's or one company's. `useDefault`
 * clears the level (both fields travel as `null`); otherwise `amount` must be
 * a whole number within the unit's range (see `RETENTION_UNIT_MAX`).
 */
export const retentionFormSchema = z
  .object({
    useDefault: z.boolean(),
    amount: z.string(),
    unit: retentionUnitSchema,
  })
  .superRefine((values, ctx) => {
    if (values.useDefault) return
    const max = RETENTION_UNIT_MAX[values.unit]
    const amount = Number(values.amount)
    if (!values.amount.trim()) {
      ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Enter the Retention Period' })
    } else if (!Number.isInteger(amount) || amount < 1 || amount > max) {
      ctx.addIssue({
        code: 'custom',
        path: ['amount'],
        message: `Enter a Whole Number from 1 to ${max}`,
      })
    }
  })

export type RetentionFormValues = z.infer<typeof retentionFormSchema>

/** The PUT body — both set, or both `null` to fall back to the level below. */
export interface RetentionPayload {
  retention_amount: number | null
  retention_unit: RetentionUnit | null
}

/** The largest `retention_amount` each unit accepts. */
export const RETENTION_UNIT_MAX: Record<RetentionUnit, number> = {
  WEEK: 520,
  MONTH: 120,
  YEAR: 10,
}
