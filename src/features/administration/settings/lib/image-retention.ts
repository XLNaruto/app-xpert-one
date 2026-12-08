import { format, parseISO } from 'date-fns'
import { RETENTION_UNIT_DAYS, RETENTION_UNIT_WORDS } from '../constants'
import type {
  AttendanceImageRetentionResponse,
  CompanyImageRetentionResponse,
  RetentionFormValues,
  RetentionPayload,
  RetentionPeriodResponse,
} from '../schemas'
import type {
  AttendanceImageRetention,
  CompanyImageRetention,
  RetentionPeriod,
} from '../types'

/* ── Mappers ────────────────────────────────────────────────────────────── */

function toRetentionPeriod(raw: RetentionPeriodResponse): RetentionPeriod {
  return { amount: raw.retention_amount, unit: raw.retention_unit }
}

export function toCompanyImageRetention(
  raw: CompanyImageRetentionResponse,
): CompanyImageRetention {
  return {
    companyId: raw.company_id,
    companyName: raw.company_name,
    override: raw.override ? toRetentionPeriod(raw.override) : null,
    effective: toRetentionPeriod(raw.effective),
    source: raw.source,
    keepFromDate: raw.keep_from_date,
  }
}

export function toAttendanceImageRetention(
  raw: AttendanceImageRetentionResponse,
): AttendanceImageRetention {
  return {
    platformDefault: toRetentionPeriod(raw.platform_default),
    accountDefault: raw.account_default ? toRetentionPeriod(raw.account_default) : null,
    accountEffective: toRetentionPeriod(raw.account_effective),
    canUpdateAccountDefault: raw.can_update_account_default,
    companies: raw.companies.map(toCompanyImageRetention),
  }
}

/** The screen with one company row swapped for the one a company PUT answered. */
export function replaceCompanyRetention(
  screen: AttendanceImageRetention,
  row: CompanyImageRetention,
): AttendanceImageRetention {
  return {
    ...screen,
    companies: screen.companies.map((c) => (c.companyId === row.companyId ? row : c)),
  }
}

/* ── Form ───────────────────────────────────────────────────────────────── */

/**
 * An editor seeded from a level's own value. When the level has none it opens
 * on "Use default", with the number pre-filled from what applies now so turning
 * the toggle off starts from something sensible.
 */
export function retentionToFormValues(
  own: RetentionPeriod | null,
  fallback: RetentionPeriod,
): RetentionFormValues {
  const shown = own ?? fallback
  return { useDefault: own === null, amount: String(shown.amount), unit: shown.unit }
}

/** The PUT body for an editor's values — both `null` when it uses the default. */
export function retentionFormToPayload(values: RetentionFormValues): RetentionPayload {
  return values.useDefault
    ? { retention_amount: null, retention_unit: null }
    : { retention_amount: Number(values.amount), retention_unit: values.unit }
}

/** The editor's own value — `null` when it falls back to the level below. */
export function retentionFormToPeriod(values: RetentionFormValues): RetentionPeriod | null {
  return values.useDefault ? null : { amount: Number(values.amount), unit: values.unit }
}

/** Does the editor differ from what the level holds now? */
export function isRetentionFormChanged(
  values: RetentionFormValues,
  own: RetentionPeriod | null,
): boolean {
  const next = retentionFormToPeriod(values)
  if (next === null || own === null) return next !== own
  return next.amount !== own.amount || next.unit !== own.unit
}

/* ── Periods ────────────────────────────────────────────────────────────── */

/** `{ 1, MONTH }` → `1 month`, `{ 6, MONTH }` → `6 months`. */
export function formatRetentionPeriod(period: RetentionPeriod): string {
  const [one, many] = RETENTION_UNIT_WORDS[period.unit]
  return `${period.amount} ${period.amount === 1 ? one : many}`
}

/** A period in rough days — WEEK 7, MONTH 30, YEAR 365. Comparison only. */
export function retentionPeriodDays(period: RetentionPeriod): number {
  return period.amount * RETENTION_UNIT_DAYS[period.unit]
}

/** Would moving from `current` to `next` delete images that are kept today? */
export function isRetentionShortened(current: RetentionPeriod, next: RetentionPeriod): boolean {
  return retentionPeriodDays(next) < retentionPeriodDays(current)
}

/** `2026-06-02` → `02-06-2026`; anything unparseable comes back as-is. */
export function formatKeepFromDate(date: string): string {
  try {
    return format(parseISO(date), 'dd-MM-yyyy')
  } catch {
    return date
  }
}
