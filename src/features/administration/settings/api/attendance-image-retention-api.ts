import { http } from '@/lib/http'
import { endpoints } from '@/lib/endpoints'
import { toApiError } from '@/lib/api-error'
import {
  attendanceImageRetentionSchema,
  companyImageRetentionSchema,
  type RetentionPayload,
} from '../schemas'
import {
  toAttendanceImageRetention,
  toCompanyImageRetention,
} from '../lib/image-retention'
import type { AttendanceImageRetention, CompanyImageRetention } from '../types'

/**
 * `/user/attendance-image-retention` — how long the selfie taken at each punch
 * is kept before the nightly 02:30 IST job deletes it. Guarded by
 * `settings:read` (GET) and `settings:update` (PUTs). The period resolves
 * company override → account default → platform default.
 */

/** GET — the account level plus every company this user can reach. */
export async function fetchAttendanceImageRetention(): Promise<AttendanceImageRetention> {
  try {
    const raw = await http.get<unknown>(endpoints.ATTENDANCE_IMAGE_RETENTION.ROOT)
    return toAttendanceImageRetention(attendanceImageRetentionSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Load the Image Retention Settings.")
  }
}

/**
 * PUT — the account default (both `null` clears it back to the platform's).
 * Answers the whole screen, since every company following the account moves too.
 */
export async function updateAccountImageRetention(
  payload: RetentionPayload,
): Promise<AttendanceImageRetention> {
  try {
    const raw = await http.put<unknown, RetentionPayload>(
      endpoints.ATTENDANCE_IMAGE_RETENTION.ROOT,
      payload,
    )
    return toAttendanceImageRetention(attendanceImageRetentionSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Save the Account Default.")
  }
}

/**
 * PUT …/companies/:id — one company's override (both `null` makes it follow the
 * account again). Answers only that company's row.
 */
export async function updateCompanyImageRetention(
  companyId: number,
  payload: RetentionPayload,
): Promise<CompanyImageRetention> {
  try {
    const raw = await http.put<unknown, RetentionPayload>(
      endpoints.ATTENDANCE_IMAGE_RETENTION.COMPANY(companyId),
      payload,
    )
    return toCompanyImageRetention(companyImageRetentionSchema.parse(raw))
  } catch (error) {
    throw toApiError(error, "Couldn't Save the Company's Retention.")
  }
}
