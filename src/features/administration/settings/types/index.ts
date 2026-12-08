import type { TaskSubmissionMode } from '@/features/office-task/common'
import type {
  RetentionSource,
  RetentionUnit,
  SettingChangeStatus,
  SettingKey,
} from '../schemas'

/** One booked change to a setting. Timestamps stay ISO-8601 UTC. */
export interface SettingChange {
  id: number
  settingKey: SettingKey
  value: TaskSubmissionMode
  previousValue: TaskSubmissionMode | null
  effectiveFrom: string
  status: SettingChangeStatus
}

/** A history row — the change plus who booked it and when. */
export interface SettingChangeHistoryItem extends SettingChange {
  createdAt: string | null
  createdByName: string | null
}

/** One company's behaviour switches, as the Settings screen reads them. */
export interface CompanySettings {
  companyId: number
  /** The modes IN FORCE right now — never the booked ones. */
  sopTaskSubmission: TaskSubmissionMode
  projectTaskSubmission: TaskSubmissionMode
  /** The booking waiting on each key, if any (the server keeps at most one). */
  scheduled: Partial<Record<SettingKey, SettingChange>>
  /** The soonest a new change may take effect — the picker's minimum. */
  earliestEffectiveFrom: string
}

/** The history list's server-side filters; `undefined` means "any". */
export interface SettingChangeFilters {
  settingKey?: SettingKey
  status?: SettingChangeStatus
}

/** A retention period — `6 MONTH`. */
export interface RetentionPeriod {
  amount: number
  unit: RetentionUnit
}

/** One company's row on the Image Retention tab. */
export interface CompanyImageRetention {
  companyId: number
  companyName: string
  /** The company's own value; `null` when it follows the account. */
  override: RetentionPeriod | null
  /** What applies to this company now. */
  effective: RetentionPeriod
  source: RetentionSource
  /** `yyyy-MM-dd` (IST) — images from this date on are kept today. */
  keepFromDate: string
}

/** The whole Image Retention tab, as GET (and the account PUT) answer it. */
export interface AttendanceImageRetention {
  platformDefault: RetentionPeriod
  /** The owner's choice; `null` when the platform default applies. */
  accountDefault: RetentionPeriod | null
  /** What applies at account level — never `null`. */
  accountEffective: RetentionPeriod
  canUpdateAccountDefault: boolean
  companies: CompanyImageRetention[]
}
