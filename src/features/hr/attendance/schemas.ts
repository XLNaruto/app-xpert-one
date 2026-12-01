import { z } from 'zod'
import { taskStatusSchema } from '@/features/office-task/common'

/**
 * Attendance Management — the wire shapes.
 *
 * Read-only screens, so there is no form schema here: these parse what the two
 * endpoints answer, and `lib/attendance-mappers` turns them into the record
 * types the components read.
 */

const totalsSchema = z.object({
  total: z.number(),
  present: z.number(),
  absent: z.number(),
  attendance_rate: z.number(),
})

/**
 * A card's own row. `id` is NULLABLE: the group read answers with an
 * "Unassigned" bucket — everybody with no posting at this level — and that
 * bucket has no department to point at, so the server sends `null`. Requiring a
 * number here threw the whole response away and the screen showed "Couldn't
 * load attendance" for a payload that was perfectly good.
 */
const groupSchema = totalsSchema.extend({
  id: z.number().nullish(),
  name: z.string(),
  code: z.string().nullish(),
})

const groupBySchema = z.enum(['department', 'designation'])

export const attendanceGroupsResponseSchema = z.object({
  date: z.string(),
  today: z.string(),
  group_by: groupBySchema,
  totals: totalsSchema,
  items: z.array(groupSchema),
  total: z.number(),
})

const employeeSchema = z.object({
  employee_id: z.number(),
  prefix: z.string().nullish(),
  name: z.string().nullish(),
  employee_full_name: z.string().nullish(),
  code: z.string().nullish(),
  photo: z.string().nullish(),
  status: z.enum(['present', 'absent']),
  attendance_id: z.number().nullish(),
  day_status: z
    .enum(['present', 'half_day', 'absent', 'leave', 'holiday', 'weekly_off', 'future'])
    .nullish(),
  check_in: z.string().nullish(),
  check_out: z.string().nullish(),
  total_hour: z.string().nullish(),
  check_in_at: z.string().nullish(),
  check_out_at: z.string().nullish(),
})

export const attendanceGroupEmployeesResponseSchema = z.object({
  date: z.string(),
  today: z.string(),
  group_by: groupBySchema,
  group: groupSchema,
  totals: totalsSchema,
  items: z.array(employeeSchema),
  total: z.number(),
})

/* ── One employee's month ───────────────────────────────────────────────── */

const dayStatusSchema = z.enum([
  'present',
  'half_day',
  'absent',
  'leave',
  'holiday',
  'weekly_off',
  'future',
])

const punchSchema = z.object({
  id: z.number(),
  event_type: z.enum(['check_in', 'check_out']),
  event_time: z.string().nullish(),
  time: z.string().nullish(),
  captured_image: z.string().nullish(),
  captured_image_url: z.string().nullish(),
  // Face-match score (0–100) for the captured image; absent on punches taken
  // without face verification.
  match_percentage: z.union([z.number(), z.string()]).nullish(),
  latitude: z.string().nullish(),
  longitude: z.string().nullish(),
  location_accuracy: z.string().nullish(),
  device: z.string().nullish(),
})

/**
 * One piece of Office Task work on a day. `kind` decides which half is filled —
 * the other half arrives as `null`, never absent. `sessions` are already clipped
 * to the day in the business zone; `end: null` means the clock is running now.
 */
const dayTaskSchema = z.object({
  kind: z.enum(['sop', 'project']),
  id: z.number(),
  assignment_id: z.number().nullable(),
  task_id: z.number().nullable(),
  task: z.string(),
  template_name: z.string().nullable(),
  slot: z.number().nullable(),
  slots: z.number().nullable(),
  status: taskStatusSchema,
  latest_percent: z.number().nullable(),
  worked_seconds: z.number(),
  sessions: z.array(z.object({ start: z.string(), end: z.string().nullable() })),
})

const monthDaySchema = z.object({
  shift_date: z.string(),
  status: dayStatusSchema,
  check_in: z.string().nullish(),
  check_out: z.string().nullish(),
  total_hour: z.string().nullish(),
  total_time: z.object({ display: z.string().nullish() }).nullish(),
  weekly_off: z.boolean().nullish(),
  holiday_name: z.string().nullish(),
  leave_type: z.string().nullish(),
  log: z.array(punchSchema).nullish(),
  /*
   * On every day, always — `[]` / `0` when there was no work. Defaulted only so
   * a server that predates Office Task work reads as "no section" rather than
   * failing the whole month.
   */
  tasks: z.array(dayTaskSchema).default([]),
  task_seconds: z.number().default(0),
})

/**
 * The month read wraps its answer in `data` — the one endpoint in this feature
 * that does, because it is the same payload `POST /employees/:id/attendance/view`
 * returns rather than a shape written for this screen.
 */
export const attendanceMonthResponseSchema = z.object({
  data: z.object({
    month: z.string(),
    employee_id: z.number(),
    today: z.string().nullish(),
    weekly_off: z.string().nullish(),
    /** `false` → no Office Task on the account or no `office-task:read`; hide the section. */
    tasks_enabled: z.boolean().default(false),
    list: z.array(monthDaySchema),
    counts: z.object({
      present: z.number(),
      half_day: z.number(),
      absent: z.number(),
      leave: z.number(),
      holiday: z.number(),
      weekly_off: z.number(),
      future: z.number(),
      elapsed: z.number(),
      working: z.number(),
    }),
  }),
})

export type AttendanceMonthResponse = z.infer<typeof attendanceMonthResponseSchema>

export type AttendanceGroupsResponse = z.infer<typeof attendanceGroupsResponseSchema>
export type AttendanceGroupEmployeesResponse = z.infer<
  typeof attendanceGroupEmployeesResponseSchema
>
