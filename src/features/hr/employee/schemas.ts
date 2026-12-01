import { z } from 'zod'
import { shiftResponseSchema } from '@/features/master/shift'
import {
  wageStructureResponseSchema,
  type WageStructurePayload,
} from '@/features/master/designation'
import {
  AMOUNT_RE,
  EMAIL_RE,
  MOBILE_RE,
  PERSON_NAME_RE,
  PIN_CODE_RE,
  RECORD_NAME_RE,
  aadhaarField,
  aadhaarIssue,
  accountNumberField,
  emailField,
  esicNumberField,
  ifscField,
  mobileField,
  optionalMatch,
  panField,
  personNameField,
  recordNameField,
  uanField,
} from '@/lib/validation'
import {
  EARLIEST_PASSING_YEAR,
  MINIMUM_EMPLOYEE_AGE,
  PERMANENT_EMPLOYMENT_TYPE,
  latestPassingYear,
} from './constants'

/**
 * Zod for the employee module: one form schema per step, plus the response shape
 * of every endpoint behind them.
 *
 * Two conventions run through the whole file:
 *
 * - **Forms hold strings.** Ids come out of a `<Combobox>` as strings and dates
 *   out of a `<DatePicker>` as `yyyy-MM-dd`; the mappers convert on the way to
 *   the API and back. So a blank field is `''`, never `null` or `undefined`.
 * - **The API's write bodies reject unknown keys** (`additionalProperties:
 *   false`), so each `*Payload` type here is exactly what may be sent — nothing
 *   is spread into a request wholesale.
 */

/* ── Shared field pieces ─────────────────────────────────────────────────── */

/** `yyyy-MM` — the month format an experience row's dates travel in. */
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * The shared patterns and field builders — a PAN, an IFSC or a person's name
 * means the same thing here as it does on every other screen. `optionalPattern`
 * is the local alias for the shared `optionalMatch`, kept because the row-level
 * `superRefine`s below read against it.
 */
const optionalPattern = optionalMatch

/** A person's name — letters and name punctuation only, never digits. */
const nameField = (label: string) => personNameField(label)

/** Whole years between a `yyyy-MM-dd` date and today. */
function yearsSince(date: string): number {
  const then = new Date(date)
  const now = new Date()
  let years = now.getFullYear() - then.getFullYear()
  const monthDelta = now.getMonth() - then.getMonth()
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < then.getDate())) years -= 1
  return years
}

/* ── Step 1 — basic detail + posting ─────────────────────────────────────── */

/**
 * Step 1's form: the person, their address, contact, health, and the FIRST
 * posting — which the API creates in the same call, hence the service fields
 * sitting on the same schema.
 *
 * The API itself requires only `company_id`, so everything marked required here
 * is a house rule: an employee record with no name, no joining date or no
 * designation is of no use to payroll, and catching that in the form beats
 * discovering it later.
 */
const employeeBasicFields = z.object({
    /** Object key from the photo presign — never the file. */
    photo: z.string(),

    /** Salutation in front of the name — optional, stored as chosen. */
    prefix: z.string().trim(),
    name: nameField('employee name'),
    gender: z.string().trim().min(1, 'Please Select a Gender'),
    birthDate: z
      .string()
      .trim()
      .min(1, 'Please Select a Date of Birth')
      .refine(
        (value) => yearsSince(value) >= MINIMUM_EMPLOYEE_AGE,
        `Employee must be at least ${MINIMUM_EMPLOYEE_AGE} years old`,
      ),
    maritalStatus: z.string().trim().min(1, 'Please Select a Marital Status'),
    relation: z.string().trim().min(1, 'Please Select a Relation'),
    relativeName: nameField('relative name'),

    currentAddress1: z
      .string()
      .trim()
      .min(1, 'Please Enter the Current Address')
      .max(255, 'Cannot Exceed 255 Characters'),
    currentAddress2: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    currentAddress3: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    currentCountry: z.string().trim().max(60, 'Cannot Exceed 60 Characters'),
    currentStateId: z.string(),
    currentDistrictId: z.string(),
    currentTaluka: recordNameField('the taluka', { required: false, max: 255 }),
    currentCity: recordNameField('the city', { required: false, max: 255 }),
    currentPinCode: optionalPattern(PIN_CODE_RE, 'PIN Code Must Be 6 Digits'),

    /**
     * UI-only: while on, the permanent block is hidden and kept in step with the
     * current one. It never reaches the API — both address sets are stored.
     */
    sameAsCurrent: z.boolean(),
    permanentAddress1: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    permanentAddress2: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    permanentAddress3: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    permanentCountry: z.string().trim().max(60, 'Cannot Exceed 60 Characters'),
    permanentStateId: z.string(),
    permanentDistrictId: z.string(),
    permanentTaluka: recordNameField('the taluka', { required: false, max: 255 }),
    permanentCity: recordNameField('the city', { required: false, max: 255 }),
    permanentPinCode: optionalPattern(PIN_CODE_RE, 'PIN Code Must Be 6 Digits'),

    mobileNumber1: mobileField({ required: true, label: 'a mobile number' }),
    mobileNumber2: mobileField(),
    landlineNumber: optionalPattern(/^\d{6,12}$/, 'Enter 6 to 12 Digits'),
    email: emailField({ required: true }),

    bloodGroup: z.string(),
    height: optionalPattern(AMOUNT_RE, 'Enter a Number, e.g. 170 or 5.8'),
    heightUnit: z.string(),
    weight: optionalPattern(AMOUNT_RE, 'Enter a Number, e.g. 68 or 68.5'),
    weightUnit: z.string(),
    isDisability: z.boolean(),
    remarks: z.string().trim().max(1000, 'Cannot Exceed 1000 Characters'),

    /**
     * The posting. Branch and department are optional because the API supports a
     * bypass hierarchy — a designation alone is a valid posting — but the
     * designation itself is what the wage structure hangs off, so it's required.
     */
    branchId: z.string(),
    departmentId: z.string(),
    designationId: z.string().trim().min(1, 'Please Select a Designation'),
    grade: z.string().trim().min(1, 'Please Select a Grade'),
    employmentType: z.string().trim().min(1, 'Please Select an Employment Type'),
    contractPeriod: z.string(),
    contractPeriodType: z.string(),
    joiningDate: z.string().trim().min(1, 'Please Select a Joining Date'),
    confirmationDate: z.string().trim().min(1, 'Please Select a Confirmation Date'),
    renewalDate: z.string(),
    isPoliceVerified: z.boolean(),
    isStampAgreement: z.boolean(),
    /** Punch only inside the site's geo-fence — off by default. */
    isGeoFenceEnabled: z.boolean(),

    /**
     * Talk. The switch is the gate; the email and password are the employee's
     * Talk login, created by the API in the same save. Both are only checked
     * while the switch is on — off, they are hidden and never sent.
     */
    isTalkEnabled: z.boolean(),
    talkEmail: z.string().trim().max(255, 'Cannot Exceed 255 Characters'),
    talkPassword: z.string().max(128, 'Cannot Exceed 128 Characters'),
    /**
     * UI-only: the Talk email already stored (`''` when the employee has no Talk
     * login yet). With a login, the email and password are optional — an empty
     * password keeps the current one. It never reaches the API.
     */
    storedTalkEmail: z.string(),

    /** Leaving is recorded here for a correction; a real exit goes through step 8. */
    leavingDate: z.string(),
    leavingReason: z.string().trim().max(500, 'Cannot Exceed 500 Characters'),
  })

/** The API's floor for a Talk password. */
export const MIN_TALK_PASSWORD = 8

/** Any 10 digits — what an EDIT accepts, so a number stored before the 6–9 rule still saves. */
const LEGACY_MOBILE_RE = /^\d{10}$/

/**
 * Step 1's cross-field rules, shared by the create and edit schemas — they
 * differ only in how strict the mobile numbers are.
 */
function withBasicRules<T extends z.ZodType<z.infer<typeof employeeBasicFields>>>(schema: T) {
  return (
    schema
      // Two numbers that are the same are one number — the alternate is there to
      // reach the employee when the first doesn't answer.
      .refine((v) => !v.mobileNumber2 || v.mobileNumber2.trim() !== v.mobileNumber1.trim(), {
        path: ['mobileNumber2'],
        message: 'Alternate Mobile Must Be Different from the Mobile Number',
      })
      // A contract only means something with a period behind it — and the API
      // wants both halves of it, the number and its unit.
      .refine(
        (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriod.trim() !== '',
        { path: ['contractPeriod'], message: 'Please Enter the Contract Period' },
      )
      .refine(
        (v) =>
          v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriodType.trim() !== '',
        { path: ['contractPeriodType'], message: 'Please Select the Contract Period Unit' },
      )
      .refine(
        (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.renewalDate.trim() !== '',
        { path: ['renewalDate'], message: 'Please Select a Renewal Date' },
      )
      // None of the posting's dates may precede the day the employee started.
      .refine(
        (v) => !v.joiningDate || !v.confirmationDate || v.confirmationDate >= v.joiningDate,
        {
          path: ['confirmationDate'],
          message: 'Confirmation Date Cannot Be Before the Joining Date',
        },
      )
      .refine((v) => !v.joiningDate || !v.renewalDate || v.renewalDate >= v.joiningDate, {
        path: ['renewalDate'],
        message: 'Renewal Date Cannot Be Before the Joining Date',
      })
      .refine((v) => !v.joiningDate || !v.leavingDate || v.leavingDate >= v.joiningDate, {
        path: ['leavingDate'],
        message: 'Leaving Date Cannot Be Before the Joining Date',
      })
      // A leaving date without a reason leaves the record unexplained, and a
      // reason without a date explains nothing — the API refuses the latter.
      .refine((v) => !v.leavingDate || v.leavingReason.trim() !== '', {
        path: ['leavingReason'],
        message: 'Please Enter the Leaving Reason',
      })
      .refine((v) => !v.leavingReason.trim() || v.leavingDate.trim() !== '', {
        path: ['leavingDate'],
        message: 'Please Select the Leaving Date for This Reason',
      })
      // Talk on and no login yet — the API creates one in this save, so it needs
      // both halves. With a login already, both may be left blank.
      .refine((v) => !v.isTalkEnabled || v.storedTalkEmail !== '' || v.talkEmail !== '', {
        path: ['talkEmail'],
        message: 'Please Enter the Talk Email',
      })
      .refine((v) => !v.isTalkEnabled || !v.talkEmail || EMAIL_RE.test(v.talkEmail), {
        path: ['talkEmail'],
        message: 'Enter a Valid Email Address',
      })
      .refine(
        (v) => !v.isTalkEnabled || v.storedTalkEmail !== '' || v.talkPassword !== '',
        { path: ['talkPassword'], message: 'Please Enter the Talk Password' },
      )
      .refine(
        (v) =>
          !v.isTalkEnabled || !v.talkPassword || v.talkPassword.length >= MIN_TALK_PASSWORD,
        {
          path: ['talkPassword'],
          message: `Talk Password Must Be at Least ${MIN_TALK_PASSWORD} Characters`,
        },
      )
  )
}

/**
 * Step 1 on CREATE — mobile numbers are 10 digits starting 6–9, as the API
 * requires on a new employee.
 */
export const employeeBasicSchema = withBasicRules(employeeBasicFields)

/**
 * Step 1 on EDIT. The API accepts any 10 digits here so numbers stored before
 * the 6–9 rule still save; the primary can't be cleared (it is the app login),
 * which the required field already enforces.
 */
export const employeeBasicEditSchema = withBasicRules(
  employeeBasicFields.extend({
    mobileNumber1: z
      .string()
      .trim()
      .min(1, 'Please Enter a Mobile Number')
      .regex(LEGACY_MOBILE_RE, 'Enter a 10-Digit Mobile Number'),
    mobileNumber2: optionalMatch(LEGACY_MOBILE_RE, 'Enter a 10-Digit Mobile Number'),
  }),
)

export type EmployeeBasicFormValues = z.infer<typeof employeeBasicFields>

/** `completed_steps` on the employee record. */
export const completedStepsResponseSchema = z.object({
  basic_detail: z.boolean(),
  kyc_detail: z.boolean(),
  wage_structure: z.boolean(),
  family_detail: z.boolean(),
  education_detail: z.boolean(),
  documents: z.boolean(),
  assets: z.boolean(),
})

/**
 * One captured face image on an employee row. `type` says which vector the shot
 * was captured for — `pose_vector` is the primary enrolment set, and
 * `secondary_vector` the re-registration set.
 */
export const employeeFaceResponseSchema = z.object({
  id: z.number(),
  key: z.string().nullish(),
  url: z.string().nullish(),
  type: z.string().nullish(),
})

/** The current posting, as it rides on an employee response. */
export const employeeServiceResponseSchema = z.object({
  id: z.number(),
  branch_id: z.number().nullish(),
  department_id: z.number().nullish(),
  designation_id: z.number().nullish(),
  grade: z.string().nullish(),
  employment_type: z.string().nullish(),
  contract_period: z.number().nullish(),
  contract_period_type: z.string().nullish(),
  joining_date: z.string().nullish(),
  confirmation_date: z.string().nullish(),
  renewal_date: z.string().nullish(),
  leaving_date: z.string().nullish(),
  leaving_reason: z.string().nullish(),
})

/**
 * One employee. The KYC columns come back here too (they live on the same table);
 * the KYC screen still reads its own endpoint, but the list renders them from
 * here rather than asking per row.
 *
 * `service` is absent on a list row and present on the detail read — which is
 * why every field below the person is `nullish`: the two responses share this
 * schema, and a list row simply carries less.
 */
export const employeeResponseSchema = z.object({
  id: z.number(),
  company_id: z.number(),
  code: z.string().nullish(),
  prefix: z.string().nullish(),
  name: z.string().nullish(),
  photo: z.string().nullish(),
  gender: z.string().nullish(),
  birth_date: z.string().nullish(),
  marital_status: z.string().nullish(),
  relation: z.string().nullish(),
  relative_name: z.string().nullish(),

  current_address1: z.string().nullish(),
  current_address2: z.string().nullish(),
  current_address3: z.string().nullish(),
  current_country: z.string().nullish(),
  current_state_id: z.number().nullish(),
  current_district_id: z.number().nullish(),
  current_taluka: z.string().nullish(),
  current_city: z.string().nullish(),
  current_pin_code: z.string().nullish(),

  permanent_address1: z.string().nullish(),
  permanent_address2: z.string().nullish(),
  permanent_address3: z.string().nullish(),
  permanent_country: z.string().nullish(),
  permanent_state_id: z.number().nullish(),
  permanent_district_id: z.number().nullish(),
  permanent_taluka: z.string().nullish(),
  permanent_city: z.string().nullish(),
  permanent_pin_code: z.string().nullish(),

  nationality: z.string().nullish(),
  mobile_number1: z.string().nullish(),
  mobile_number2: z.string().nullish(),
  landline_number: z.string().nullish(),
  email: z.string().nullish(),

  blood_group: z.string().nullish(),
  height: z.string().nullish(),
  height_unit: z.string().nullish(),
  weight: z.string().nullish(),
  weight_unit: z.string().nullish(),
  is_disability: z.boolean().nullish(),
  remarks: z.string().nullish(),
  is_police_verified: z.boolean().nullish(),
  is_stamp_agreement: z.boolean().nullish(),
  /**
   * The employee app makes this person punch inside their company/department's
   * geo-fence. On every list row and the detail read; `false` when absent.
   */
  is_geo_fence_enabled: z.boolean().nullish(),
  /** Whether this employee may use Talk. */
  is_talk_enabled: z.boolean().nullish(),
  /** The employee's Talk login email — `null` when they have no Talk login yet. */
  talk_email: z.string().nullish(),

  /**
   * KYC columns. They live on the employee table, so they ride on every read —
   * the KYC *screen* still uses its own endpoint, but the list shows these.
   */
  pf_number: z.string().nullish(),
  uan_number: z.string().nullish(),
  esic_number: z.string().nullish(),
  bank_id: z.number().nullish(),
  bank_account_number: z.string().nullish(),
  bank_branch_name: z.string().nullish(),
  ifsc_code: z.string().nullish(),
  aadhar_number: z.string().nullish(),

  completed_steps: completedStepsResponseSchema.nullish(),
  /**
   * List rows only: `false` while the employee has a RUNNING service in the
   * company, `true` once it's closed (relieved or transferred away) — or was
   * never opened (step 1 incomplete). A future leaving date already counts.
   */
  exit: z.boolean().nullish(),
  service: employeeServiceResponseSchema.nullish(),
  /** Every face image captured for this employee — empty when none is enrolled. */
  employee_faces: z.array(employeeFaceResponseSchema).nullish(),

  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeResponse = z.infer<typeof employeeResponseSchema>

export const employeesResponseSchema = z.object({
  items: z.array(employeeResponseSchema),
  total: z.number(),
})

/**
 * `GET /user/employees/list` — the PICKER row, four columns and nothing else.
 *
 * A different read from the register above: it spans every non-deleted company
 * of the account (so it takes no `company_id`), carries no posting, no wage and
 * no face, and its `search` matches the NAME alone. Use it wherever a screen
 * points AT an employee rather than showing them.
 */
export const employeePickerResponseSchema = z.object({
  id: z.number(),
  name: z.string().nullish(),
  primary_mobile_number: z.string().nullish(),
  email: z.string().nullish(),
})
export type EmployeePickerResponse = z.infer<typeof employeePickerResponseSchema>

export const employeePickerListResponseSchema = z.object({
  items: z.array(employeePickerResponseSchema),
  total: z.number(),
})

/** What `DELETE /user/employees/:id/face` answers. */
export const deleteFaceResponseSchema = z.object({
  employee_id: z.number(),
  face_id: z.number(),
  deleted_images: z.number(),
})

/** What `GET` / `PUT /user/employees/:id/geo-fence` answer. */
export const employeeGeoFenceResponseSchema = z.object({
  employee_id: z.number(),
  is_geo_fence_enabled: z.boolean(),
})
export type EmployeeGeoFenceResponse = z.infer<typeof employeeGeoFenceResponseSchema>

/**
 * The create body. `company_id` is the only field the API insists on; everything
 * else is optional and an omitted key is simply not stored.
 */
export interface EmployeeBasicPayload {
  company_id?: number
  prefix: string | null
  name: string | null
  photo: string | null
  gender: string | null
  birth_date: string | null
  marital_status: string | null
  relation: string | null
  relative_name: string | null

  current_address1: string | null
  current_address2: string | null
  current_address3: string | null
  current_country: string | null
  current_state_id: number | null
  current_district_id: number | null
  current_taluka: string | null
  current_city: string | null
  current_pin_code: string | null

  permanent_address1: string | null
  permanent_address2: string | null
  permanent_address3: string | null
  permanent_country: string | null
  permanent_state_id: number | null
  permanent_district_id: number | null
  permanent_taluka: string | null
  permanent_city: string | null
  permanent_pin_code: string | null

  mobile_number1: string | null
  mobile_number2: string | null
  landline_number: string | null
  email: string | null

  blood_group: string | null
  height: string | null
  height_unit: string | null
  weight: string | null
  weight_unit: string | null
  is_disability: boolean
  remarks: string | null

  branch_id: number | null
  department_id: number | null
  designation_id: number | null
  grade: string | null
  employment_type: string | null
  contract_period: number | null
  contract_period_type: string | null
  joining_date: string | null
  confirmation_date: string | null
  renewal_date: string | null
  is_police_verified: boolean
  is_stamp_agreement: boolean
  is_geo_fence_enabled: boolean
  /** Create: omitted = `false`. Edit: omitted = unchanged. */
  is_talk_enabled?: boolean
  /** Required with Talk on when the employee has no Talk login yet. */
  talk_email?: string
  /** Same rule as `talk_email`; never returned. Omitted = keep the current one. */
  talk_password?: string
  leaving_date: string | null
  leaving_reason: string | null
}

/** The edit body — the same fields, minus the tenant, which can't be moved. */
export type EmployeeBasicUpdatePayload = Omit<EmployeeBasicPayload, 'company_id'>

/* ── Step 2 — KYC ────────────────────────────────────────────────────────── */

/**
 * KYC. Aadhaar and the bank block are required because payroll can't run without
 * them; the rest of the identity documents are recorded when the employee
 * produces them.
 */
export const employeeKycSchema = z
  .object({
    pfNumber: z.string().trim().max(50, 'Cannot Exceed 50 Characters'),
    uanNumber: uanField(),
    esicNumber: esicNumberField(),

    bankId: z.string().trim().min(1, 'Please Select a Bank'),
    bankAccountNumber: accountNumberField({ required: true }),
    bankBranchName: recordNameField('the branch name', { required: false, max: 150 }),
    ifscCode: ifscField({ required: true }),

    aadharNumber: aadhaarField({ required: true }),
    nameAsPerAadhar: personNameField('the name as per Aadhaar'),
    panNumber: panField(),
    epicNumber: z.string().trim().max(50, 'Cannot Exceed 50 Characters'),
    rationCardNumber: z.string().trim().max(50, 'Cannot Exceed 50 Characters'),

    drivingLicenceNumber: z.string().trim().max(50, 'Cannot Exceed 50 Characters'),
    drivingLicenceExpiryDate: z.string(),

    passportNumber: optionalPattern(
      /^[A-Z][0-9]{7}$/,
      'Enter a Valid Passport Number, e.g. A1234567',
    ),
    passportValidFrom: z.string(),
    passportValidTo: z.string(),
  })
  // The endpoint enforces no cross-date rule, so the form does.
  .refine(
    (v) => !v.passportValidFrom || !v.passportValidTo || v.passportValidTo >= v.passportValidFrom,
    { path: ['passportValidTo'], message: '"Valid to" cannot be before "valid from"' },
  )
  .refine((v) => !v.drivingLicenceExpiryDate || v.drivingLicenceNumber.trim() !== '', {
    path: ['drivingLicenceNumber'],
    message: 'Please Enter the Licence Number',
  })
  .refine((v) => (!v.passportValidFrom && !v.passportValidTo) || v.passportNumber.trim() !== '', {
    path: ['passportNumber'],
    message: 'Please Enter the Passport Number',
  })

export type EmployeeKycFormValues = z.infer<typeof employeeKycSchema>

export const employeeKycResponseSchema = z.object({
  employee_id: z.number(),
  pf_number: z.string().nullish(),
  uan_number: z.string().nullish(),
  esic_number: z.string().nullish(),
  bank_id: z.number().nullish(),
  bank_account_number: z.string().nullish(),
  bank_branch_name: z.string().nullish(),
  ifsc_code: z.string().nullish(),
  aadhar_number: z.string().nullish(),
  name_as_per_aadhar: z.string().nullish(),
  pan_number: z.string().nullish(),
  epic_number: z.string().nullish(),
  ration_card_number: z.string().nullish(),
  driving_licence_number: z.string().nullish(),
  driving_licence_expiry_date: z.string().nullish(),
  passport_number: z.string().nullish(),
  passport_valid_from: z.string().nullish(),
  passport_valid_to: z.string().nullish(),
})

export type EmployeeKycResponse = z.infer<typeof employeeKycResponseSchema>

/**
 * The KYC body, shared by the first save and every edit. POST is a full
 * overwrite (an omitted key is stored as `null`) and PATCH is partial, but the
 * form always submits every field — so one body serves both.
 */
export interface EmployeeKycPayload {
  pf_number: string | null
  uan_number: string | null
  esic_number: string | null
  bank_id: number | null
  bank_account_number: string | null
  bank_branch_name: string | null
  ifsc_code: string | null
  aadhar_number: string | null
  name_as_per_aadhar: string | null
  pan_number: string | null
  epic_number: string | null
  ration_card_number: string | null
  driving_licence_number: string | null
  driving_licence_expiry_date: string | null
  passport_number: string | null
  passport_valid_from: string | null
  passport_valid_to: string | null
}

/* ── Step 3 — the inherited wage structure ───────────────────────────────── */

export const employeeWageComponentResponseSchema = z.object({
  pay_component_id: z.number(),
  component_type: z.string().nullish(),
  sort_order: z.number(),
  amount: z.number(),
  amount_type: z.string(),
  pf_applicable: z.boolean().nullish(),
  esic_applicable: z.boolean().nullish(),
  pt_applicable: z.boolean().nullish(),

  /* The payout schedule — the same five fields every configured head carries. */
  payout_frequency: z.string().nullish(),
  start_month: z.number().nullish(),
  amount_mode: z.string().nullish(),
  payroll_calculation: z.string().nullish(),
  calculation_base: z.string().nullish(),
})

export type EmployeeWageComponentResponse = z.infer<
  typeof employeeWageComponentResponseSchema
>

export const employeeWageStructureResponseSchema = z.object({
  employee_id: z.number(),
  employee_service_id: z.number(),
  designation_id: z.number().nullish(),
  designation_wage_structure_id: z.number().nullish(),
  applicable_date: z.string().nullish(),
  salary_type: z.string().nullish(),
  wages_per_day: z.number().nullish(),
  basic_pay: z.number().nullish(),
  working_day_calculation_type: z.string().nullish(),
  working_days: z.number().nullish(),
  extra_day_amount_per_day: z.number().nullish(),
  weekly_off: z.string().nullish(),

  is_pf_act_applicable: z.boolean().nullish(),
  pf_deduction_type: z.string().nullish(),
  pf_deduction_amount: z.number().nullish(),
  is_employee_pf_contribution_on_wage_limit: z.boolean().nullish(),
  is_employer_pf_contribution_on_wage_limit: z.boolean().nullish(),

  is_esic_act_applicable: z.boolean().nullish(),
  esic_deduction_basis: z.string().nullish(),
  esic_start_date: z.string().nullish(),

  is_pt_act_applicable: z.boolean().nullish(),
  pt_act_type: z.string().nullish(),
  pt_amount: z.number().nullish(),

  is_lwf_act_applicable: z.boolean().nullish(),
  is_lwf_deduct_from_wages: z.boolean().nullish(),
  lwf_act_type: z.string().nullish(),
  lwf_amount: z.number().nullish(),

  is_overtime_applicable: z.boolean().nullish(),
  overtime_rate_per_hour: z.number().nullish(),
  is_pf_applicable_on_overtime: z.boolean().nullish(),
  is_esic_applicable_on_overtime: z.boolean().nullish(),
  is_pt_applicable_on_overtime: z.boolean().nullish(),

  is_tds_act_applicable: z.boolean().nullish(),
  is_disability: z.boolean().nullish(),

  salary_components: z.array(employeeWageComponentResponseSchema).nullish(),
})

export type EmployeeWageStructureResponse = z.infer<
  typeof employeeWageStructureResponseSchema
>


/* ── Step 3 — the employee's OWN wage ────────────────────────────────────── */

/**
 * One stored version of the employee's own wage.
 *
 * The same forty-odd fields a designation's wage structure carries — the override
 * is priced the same way, it just sits a tier above — so the designation kit's own
 * response schema parses it, extended with the posting the version was saved
 * against.
 *
 * `salary_components` rides on it (inherited from the designation's schema, where
 * it is optional) and is **the heads that version was saved with**: an employee's
 * wage version can now carry a head list of its own, and an empty one means that
 * version fell back to the designation's catalog. Unlike the designation's rows
 * these heads carry no row id of their own, which is why that field is optional
 * on the shared schema.
 */
export const employeeWageVersionResponseSchema = wageStructureResponseSchema.extend({
  employee_service_id: z.number(),
})

export type EmployeeWageVersionResponse = z.infer<
  typeof employeeWageVersionResponseSchema
>

/**
 * `GET /user/employees/:id/wage` — what the employee is paid, and by which tier.
 *
 * `source` answers the priority question, and `effective_wage` is whichever
 * candidate won it, so the screen renders one block either way. The two
 * candidates come back beside it so an override can be shown against what it
 * overrides, and `versions` is the override's own history, newest first.
 */
export const employeeWageResponseSchema = z.object({
  employee_id: z.number(),
  employee_service_id: z.number(),
  designation_id: z.number().nullish(),
  /** `null` when neither tier has priced this employee yet. */
  source: z.enum(['EMPLOYEE', 'DESIGNATION']).nullish(),
  effective_wage: wageStructureResponseSchema.nullish(),
  own_wage: employeeWageVersionResponseSchema.nullish(),
  designation_wage_structure: wageStructureResponseSchema.nullish(),
  /**
   * The heads **in force** — the employee's own list where they have one, the
   * designation's catalog otherwise. The API has already resolved which.
   */
  salary_components: z.array(employeeWageComponentResponseSchema).nullish(),
  /**
   * Which tier priced the HEADS — a separate question from `source`, which says
   * which tier priced the WAGE. An employee can legitimately be
   * `source: EMPLOYEE` with `component_source: DESIGNATION`: their own basic pay,
   * the designation's allowances. Neither is derivable from the other.
   */
  component_source: z.enum(['EMPLOYEE', 'DESIGNATION']).nullish(),
  /** The employee's OWN head list — empty when they inherit the catalog. */
  own_salary_components: z.array(employeeWageComponentResponseSchema).nullish(),
  /** The designation's catalog, so an override can be shown against it. */
  designation_salary_components: z
    .array(employeeWageComponentResponseSchema)
    .nullish(),
  versions: z.array(employeeWageVersionResponseSchema).nullish(),
})

export type EmployeeWageResponse = z.infer<typeof employeeWageResponseSchema>

/*
 * There is no form schema here. The override is captured on the SAME grid the
 * designation's history uses — `wageStructureFormSchema` and its rows — because
 * it is the same wage structure, priced one tier up. See
 * `hooks/use-employee-wage-form.ts`.
 */

/**
 * The body both wage writes take.
 *
 * `effective_from` is required on the POST — the month the employee goes onto
 * their own terms — and optional on the PATCH, where sending it *corrects* the
 * month of the version being edited rather than moving the pay to a later one.
 *
 * Every field the grid carries is sent on both, blank ones included: an omitted
 * field on a POST inherits whatever priced the employee before, and on a PATCH
 * stays as stored — either way, leaving one out would silently keep a value the
 * user just cleared.
 *
 * The four settings the grid has no column for (PF/ESIC/PT on overtime,
 * recovering LWF from wages) are deliberately absent — not sending them is what
 * carries them forward, by the same seed-and-keep rule.
 *
 * `salary_components` is the one field with THREE meaningful states on the POST,
 * and they do three different things:
 *
 * - **omitted** — "the heads are not what I am editing". A new version is SEEDED
 *   with whatever priced the person before it (their own previous version's heads
 *   if any, else the designation's catalog); an existing version's heads are left
 *   untouched. This is what a form that only edits basic pay must send.
 * - **a list** — this employee is on THEIR OWN heads. It replaces the version's
 *   list, and the designation's catalog stops applying to them entirely. The
 *   override is wholesale, never merged head by head: "no HRA for this person"
 *   would be inexpressible otherwise.
 * - **`[]`** — put them back on the designation's heads.
 *
 * On the PATCH there is no seeding: sent replaces, omitted leaves untouched.
 */
export interface EmployeeWagePayload extends WageStructurePayload {
  effective_from?: string
}


/* ── Repeatable row lists ────────────────────────────────────────────────── */

/**
 * The row lists behind steps 4 to 7.
 *
 * Each of those steps is a card list with one Save, over an API that writes one
 * row per call — so the form holds `{ rows: [...] }` and the step's save diffs it
 * (see `lib/save-rows.ts`). Two consequences shape the schemas below:
 *
 * - **A row carries its server `id`** when it came back from a read, and doesn't
 *   when the user just added it. That is what tells a POST from a PATCH.
 * - **A blank row is legal — unless it's the only one.** The list always keeps one
 *   card on screen so there's something to type into, so an *extra* untouched card
 *   is skipped by both the rules and the save: validating it would block the step,
 *   saving it would create a junk record. But a list where *every* card is blank has
 *   recorded nothing, and the step must not pass — so the first card is held to the
 *   full rules there, which marks every missing answer at once rather than one
 *   field at a time (`rowNeedsRules`).
 *
 * The refine reports issues at `[index, 'field']`, which zod prefixes with the
 * array's own path — so react-hook-form receives `rows.2.fullName` and the message
 * lands under the right control in the right card.
 */

/** Is every one of `keys` blank on this row? */
function rowIsBlank(row: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.every((key) => {
    const value = row[key]
    return value === undefined || value === null || String(value).trim() === ''
  })
}

/**
 * Do this row's field rules run?
 *
 * Yes for any row with something in it, and yes for the first card of an all-blank
 * list — that list has recorded nothing, and reporting every required field of card
 * one is how the step says so. An extra blank card alongside a filled one is
 * skipped: it's the empty card the list always keeps on screen.
 */
function rowNeedsRules<TRow extends Record<string, unknown>>(
  rows: readonly TRow[],
  index: number,
  keys: readonly string[],
): boolean {
  if (!rowIsBlank(rows[index], keys)) return true
  return index === 0 && rows.every((row) => rowIsBlank(row, keys))
}

/** The server id a saved row carries; absent on one the user just added. */
const rowId = z.number().optional()

/* ── Step 4 — family ─────────────────────────────────────────────────────── */

/** One family member. Nothing is required at field level — see `rowIsBlank`. */
export const employeeFamilyRowSchema = z.object({
  id: rowId,
  fullName: z.string(),
  relation: z.string(),
  birthDate: z.string(),
  aadharNumber: z.string(),
  isNominee: z.boolean(),
})

export type EmployeeFamilyFormValues = z.infer<typeof employeeFamilyRowSchema>

/** What makes a family row real — a row with none of these is skipped. */
export const FAMILY_ROW_KEYS = [
  'fullName',
  'relation',
  'birthDate',
  'aadharNumber',
] as const

export const employeeFamilyListSchema = z.object({
  rows: z.array(employeeFamilyRowSchema).superRefine((rows, ctx) => {
    const today = new Date().toISOString().slice(0, 10)

    rows.forEach((row, index) => {
      if (!rowNeedsRules(rows, index, FAMILY_ROW_KEYS)) return

      const name = row.fullName.trim()
      if (name === '') {
        ctx.addIssue({ code: 'custom', path: [index, 'fullName'], message: 'Please Enter the Name' })
      } else if (name.length < 2) {
        ctx.addIssue({ code: 'custom', path: [index, 'fullName'], message: 'Minimum 2 Characters' })
      } else if (!PERSON_NAME_RE.test(name)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'fullName'],
          message: "A Name Can Only Use Letters, Spaces and . ' -",
        })
      }

      if (row.relation.trim() === '') {
        ctx.addIssue({ code: 'custom', path: [index, 'relation'], message: 'Please Select a Relation' })
      }

      if (row.birthDate && row.birthDate > today) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'birthDate'],
          message: 'Date of Birth Cannot Be in the Future',
        })
      }

      const aadharIssue = aadhaarIssue(row.aadharNumber)
      if (aadharIssue) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'aadharNumber'],
          message: aadharIssue,
        })
      }
    })
  }),
})

export type EmployeeFamilyListFormValues = z.infer<typeof employeeFamilyListSchema>

export const employeeFamilyResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number().nullish(),
  full_name: z.string().nullish(),
  relation: z.string().nullish(),
  birth_date: z.string().nullish(),
  aadhar_number: z.string().nullish(),
  is_nominee: z.boolean().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeFamilyResponse = z.infer<typeof employeeFamilyResponseSchema>

export const employeeFamilyListResponseSchema = z.object({
  items: z.array(employeeFamilyResponseSchema),
  total: z.number(),
})

export interface EmployeeFamilyPayload {
  full_name: string
  relation: string | null
  birth_date: string | null
  aadhar_number: string | null
  is_nominee: boolean
}

/* ── Step 5a — education ─────────────────────────────────────────────────── */

export const employeeEducationRowSchema = z.object({
  id: rowId,
  educationName: z.string(),
  board: z.string(),
  passingYear: z.string(),
  percentage: z.string(),
})

export type EmployeeEducationFormValues = z.infer<typeof employeeEducationRowSchema>

/** What makes an education row real. */
export const EDUCATION_ROW_KEYS = [
  'educationName',
  'board',
  'passingYear',
  'percentage',
] as const

const PERCENTAGE_RE = /^\d{1,3}(\.\d{1,2})?$/

/** Per-row rules, shared by the education list and reused by the step's form. */
function refineEducationRows(rows: EmployeeEducationFormValues[], ctx: z.RefinementCtx) {
  rows.forEach((row, index) => {
    if (!rowNeedsRules(rows, index, EDUCATION_ROW_KEYS)) return

    const qualification = row.educationName.trim()
    if (qualification === '') {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'educationName'],
        message: 'Please Enter the Qualification',
      })
    } else if (!RECORD_NAME_RE.test(qualification)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'educationName'],
        message: 'A Qualification Must Contain at Least One Letter',
      })
    }

    const board = row.board.trim()
    if (board !== '' && !RECORD_NAME_RE.test(board)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'board'],
        message: 'A Board Name Must Contain at Least One Letter',
      })
    }
    const year = row.passingYear.trim()
    if (year === '') {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'passingYear'],
        message: 'Please Select the Passing Year',
      })
    } else if (
      !/^\d{4}$/.test(year) ||
      Number(year) < EARLIEST_PASSING_YEAR ||
      Number(year) > latestPassingYear()
    ) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'passingYear'],
        message: `Passing year must be between ${EARLIEST_PASSING_YEAR} and ${latestPassingYear()}`,
      })
    }

    const percentage = row.percentage.trim()
    if (percentage !== '') {
      if (!PERCENTAGE_RE.test(percentage)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'percentage'],
          message: 'Enter a Percentage, e.g. 78 or 78.5',
        })
      } else if (Number(percentage) > 100) {
        ctx.addIssue({ code: 'custom', path: [index, 'percentage'], message: 'Cannot Exceed 100' })
      }
    }
  })
}

export const employeeEducationResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number().nullish(),
  education_name: z.string().nullish(),
  board: z.string().nullish(),
  passing_year: z.string().nullish(),
  percentage: z.string().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeEducationResponse = z.infer<typeof employeeEducationResponseSchema>

export const employeeEducationListResponseSchema = z.object({
  items: z.array(employeeEducationResponseSchema),
  total: z.number(),
})

export interface EmployeeEducationPayload {
  education_name: string
  passing_year: string
  board: string | null
  percentage: string | null
}

/* ── Step 5b — experience ────────────────────────────────────────────────── */

/**
 * Prior employment. Both dates are months — the API rejects a full date.
 *
 * The list itself lives on the step-5 form alongside education, since the two are
 * captured together; `isFresher` is a UI flag that hides and skips this half.
 */
export const employeeExperienceRowSchema = z.object({
  id: rowId,
  companyName: z.string(),
  fromDate: z.string(),
  toDate: z.string(),
  designation: z.string(),
  salary: z.string(),
  /** What `salary` is quoted for. Blank means the row doesn't say. */
  ctcType: z.enum(['', 'MONTHLY', 'YEARLY']),
  leavingReason: z.string(),
  contactPersonName: z.string(),
  contactPersonNumber: z.string(),
  contactPersonEmail: z.string(),
  /**
   * The verification block moves as a unit — the API refuses a remark nobody
   * signed, and clears the verifier when the switch goes off.
   */
  isVerified: z.boolean(),
  verificationReview: z.string(),
  /** Read-only, seeded from the list read so the card can name the verifier. */
  verifiedByName: z.string(),
})

export type EmployeeExperienceFormValues = z.infer<typeof employeeExperienceRowSchema>

/** What makes an experience row real. */
export const EXPERIENCE_ROW_KEYS = [
  'companyName',
  'fromDate',
  'toDate',
  'designation',
  'salary',
  'ctcType',
  'leavingReason',
  'contactPersonName',
  'contactPersonNumber',
  'contactPersonEmail',
] as const

/** Per-row rules for prior employment. */
function refineExperienceRows(
  rows: EmployeeExperienceFormValues[],
  ctx: z.RefinementCtx,
) {
  rows.forEach((row, index) => {
    if (!rowNeedsRules(rows, index, EXPERIENCE_ROW_KEYS)) return

    const company = row.companyName.trim()
    if (company === '') {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'companyName'],
        message: 'Please Enter the Company Name',
      })
    } else if (!RECORD_NAME_RE.test(company)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'companyName'],
        message: 'A Company Name Must Contain at Least One Letter',
      })
    }

    const designation = row.designation.trim()
    if (designation === '') {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'designation'],
        message: 'Please Enter the Designation',
      })
    } else if (!RECORD_NAME_RE.test(designation)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'designation'],
        message: 'A Designation Must Contain at Least One Letter',
      })
    }

    const contactPerson = row.contactPersonName.trim()
    if (contactPerson !== '' && !PERSON_NAME_RE.test(contactPerson)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'contactPersonName'],
        message: "A Name Can Only Use Letters, Spaces and . ' -",
      })
    }

    // The API takes `YYYY-MM` and nothing else, so both ends are month values.
    if (!MONTH_RE.test(row.fromDate)) {
      ctx.addIssue({ code: 'custom', path: [index, 'fromDate'], message: 'Pick a from Month' })
    }
    if (!MONTH_RE.test(row.toDate)) {
      ctx.addIssue({ code: 'custom', path: [index, 'toDate'], message: 'Pick a to Month' })
    } else if (MONTH_RE.test(row.fromDate) && row.toDate < row.fromDate) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'toDate'],
        // The endpoint enforces no ordering, so the form does.
        message: '"To" month cannot be before the "from" month',
      })
    }

    const salary = row.salary.trim()
    if (salary !== '' && !AMOUNT_RE.test(salary)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'salary'],
        message: 'Enter an Amount, e.g. 25000',
      })
    }

    const contact = row.contactPersonNumber.trim()
    if (contact !== '' && !MOBILE_RE.test(contact)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'contactPersonNumber'],
        message: 'Enter a Valid 10-Digit Mobile Number',
      })
    }

    const contactEmail = row.contactPersonEmail.trim()
    if (contactEmail !== '' && !EMAIL_RE.test(contactEmail)) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'contactPersonEmail'],
        message: 'Enter a Valid Email Address',
      })
    } else if (contactEmail.length > 255) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'contactPersonEmail'],
        message: 'Keep the Email Address Under 255 Characters',
      })
    }

    /*
     * A remark nobody signed is a 400 on the API — the switch is what authorises
     * it — so the form refuses it here rather than letting the save fail.
     */
    if (!row.isVerified && row.verificationReview.trim() !== '') {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'verificationReview'],
        message: 'Turn Verified on Before Recording What the Verifier Said',
      })
    }
    if (row.verificationReview.trim().length > 2000) {
      ctx.addIssue({
        code: 'custom',
        path: [index, 'verificationReview'],
        message: 'Keep the Review Under 2000 Characters',
      })
    }
  })
}

/**
 * Step 5's whole form: both collections plus the fresher flag. One schema, because
 * one Save covers both halves of the screen.
 */
export const employeeEducationStepSchema = z.object({
  educations: z.array(employeeEducationRowSchema).superRefine(refineEducationRows),
  /** UI-only: while on, the experience rows are hidden and never validated or sent. */
  isFresher: z.boolean(),
  experiences: z.array(employeeExperienceRowSchema),
})

export type EmployeeEducationStepFormValues = z.infer<typeof employeeEducationStepSchema>

/**
 * The same schema with the experience half enforced — used when the fresher switch
 * is off. Kept as a separate resolver rather than a conditional refine so the rules
 * genuinely don't run for a fresher.
 */
export const employeeEducationStepWithExperienceSchema = z.object({
  educations: z.array(employeeEducationRowSchema).superRefine(refineEducationRows),
  isFresher: z.boolean(),
  experiences: z.array(employeeExperienceRowSchema).superRefine(refineExperienceRows),
})

export const employeeExperienceResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number().nullish(),
  company_name: z.string().nullish(),
  from_date: z.string().nullish(),
  to_date: z.string().nullish(),
  designation: z.string().nullish(),
  salary: z.string().nullish(),
  leaving_reason: z.string().nullish(),
  contact_person_name: z.string().nullish(),
  contact_person_number: z.string().nullish(),
  contact_email: z.string().nullish(),
  ctc_type: z.enum(['MONTHLY', 'YEARLY']).nullish(),
  is_verified: z.boolean().nullish(),
  /** A `users.id`. Stamped by the API from the caller — never sent by us. */
  verified_by: z.number().nullish(),
  verification_review: z.string().nullish(),
  /** List rows only — the single-row GET resolves no name. */
  verified_by_name: z.string().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeExperienceResponse = z.infer<typeof employeeExperienceResponseSchema>

export const employeeExperienceListResponseSchema = z.object({
  items: z.array(employeeExperienceResponseSchema),
  total: z.number(),
})

/**
 * The experience body. `verified_by` is deliberately absent: the API stamps the
 * logged-in user whenever `is_verified: true` arrives, so nobody can attribute a
 * verification to a colleague.
 */
export interface EmployeeExperiencePayload {
  company_name: string
  from_date: string
  to_date: string
  designation: string
  salary: string | null
  ctc_type: 'MONTHLY' | 'YEARLY' | null
  leaving_reason: string | null
  contact_person_name: string | null
  contact_person_number: string | null
  contact_email: string | null
  is_verified: boolean
  verification_review: string | null
}

/* ── Step 6 — documents ──────────────────────────────────────────────────── */

/**
 * One attachment. `document` holds the object key the presigned upload returned,
 * which is why it's a required string: a row with no file behind it is rejected
 * by the API and would show as an empty attachment in the list.
 */
export const employeeDocumentRowSchema = z.object({
  id: rowId,
  documentTypeId: z.string(),
  documentId: z.string(),
  expiryDate: z.string(),
  /** The object key the presigned upload returned — never the file itself. */
  document: z.string(),
})

export type EmployeeDocumentFormValues = z.infer<typeof employeeDocumentRowSchema>

/** What makes a document row real. */
export const DOCUMENT_ROW_KEYS = [
  'documentTypeId',
  'documentId',
  'expiryDate',
  'document',
] as const

export const employeeDocumentListSchema = z.object({
  rows: z.array(employeeDocumentRowSchema).superRefine((rows, ctx) => {
    rows.forEach((row, index) => {
      if (!rowNeedsRules(rows, index, DOCUMENT_ROW_KEYS)) return

      if (row.documentTypeId.trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'documentTypeId'],
          message: 'Please Select a Document Type',
        })
      }
      if (row.documentId.trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'documentId'],
          message: 'Please Select a Document',
        })
      }
      // The API rejects a row with no file behind it, and an attachment without
      // one would show as an empty entry — so the upload is what makes it savable.
      if (row.document.trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'document'],
          message: 'Please Upload the File',
        })
      }
    })
  }),
})

export type EmployeeDocumentListFormValues = z.infer<typeof employeeDocumentListSchema>

export const employeeDocumentResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number().nullish(),
  document_type_id: z.number().nullish(),
  document_type_name: z.string().nullish(),
  document_id: z.number().nullish(),
  document_name: z.string().nullish(),
  expiry_date: z.string().nullish(),
  document: z.string().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeDocumentResponse = z.infer<typeof employeeDocumentResponseSchema>

export const employeeDocumentListResponseSchema = z.object({
  items: z.array(employeeDocumentResponseSchema),
  total: z.number(),
})

export interface EmployeeDocumentPayload {
  document_type_id: number
  document_id: number
  document: string
  expiry_date: string | null
}

/* ── Step 7 — assets ─────────────────────────────────────────────────────── */

export const employeeAssetRowSchema = z.object({
  id: rowId,
  assetId: z.string(),
  /**
   * The variant handed over — the countable thing under the asset, and what
   * actually moves stock. Optional: an asset with no variants is still a valid
   * handout, and every row written before variants existed is exactly that.
   */
  variantId: z.string(),
  /**
   * Form-only: does the picked asset actually carry variants? Answered by the
   * variant query on the row, not by the API payload, and it's what makes the
   * variant required — an asset with no variants has nothing to pick.
   */
  hasVariants: z.boolean(),
  status: z.string(),
  assignedDate: z.string(),
  validTill: z.string(),
  remarks: z.string().trim().max(1000, 'Cannot Exceed 1000 Characters'),
  /**
   * Which unit this is — "IMEI" / "354812345678901" — for telling apart several
   * handouts of the same asset and variant. Optional, but a pair: both or neither.
   */
  identificationTitle: z.string().max(100, 'Maximum 100 Characters'),
  identificationValue: z.string().max(100, 'Maximum 100 Characters'),
})

export type EmployeeAssetFormValues = z.infer<typeof employeeAssetRowSchema>

/**
 * What makes an asset row real.
 *
 * `status` is deliberately absent: a blank row opens on `ASSIGNED`, so counting it
 * would make every empty card look filled in.
 */
export const ASSET_ROW_KEYS = [
  'assetId',
  'variantId',
  'assignedDate',
  'validTill',
  'remarks',
  'identificationTitle',
  'identificationValue',
] as const

export const employeeAssetListSchema = z.object({
  rows: z.array(employeeAssetRowSchema).superRefine((rows, ctx) => {
    /**
     * One unit, one row. The dropdowns already grey out what another card holds;
     * this catches the rest — rows seeded from the server, or a pick made before
     * the asset master landed. Keyed per variant for an asset that has them, and
     * on the asset itself for one that doesn't: a variant-less asset has nothing
     * under it to tell two rows apart.
     */
    const seen = new Map<string, number>()

    rows.forEach((row, index) => {
      if (!rowNeedsRules(rows, index, ASSET_ROW_KEYS)) return

      if (row.assetId.trim() === '') {
        ctx.addIssue({ code: 'custom', path: [index, 'assetId'], message: 'Please Select an Asset' })
      }
      if (row.hasVariants && row.variantId.trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'variantId'],
          message: 'Please Select a Variant',
        })
      }
      if (row.status.trim() === '') {
        ctx.addIssue({ code: 'custom', path: [index, 'status'], message: 'Please Select a Status' })
      }
      if (row.assignedDate.trim() === '') {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'assignedDate'],
          message: 'Please Pick an Assigned Date',
        })
      }
      if (row.assetId.trim() !== '' && (!row.hasVariants || row.variantId.trim() !== '')) {
        const key = row.hasVariants ? `${row.assetId}|${row.variantId}` : row.assetId
        if (seen.has(key)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, row.hasVariants ? 'variantId' : 'assetId'],
            message: row.hasVariants
              ? 'This variant is already on another card'
              : 'This asset is already on another card',
          })
        } else {
          seen.set(key, index)
        }
      }

      // The API refuses half a pair, so flag the empty side before it gets there.
      const hasTitle = row.identificationTitle.trim() !== ''
      const hasValue = row.identificationValue.trim() !== ''
      if (hasTitle && !hasValue) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'identificationValue'],
          message: 'Please Enter the Identification Value',
        })
      }
      if (hasValue && !hasTitle) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'identificationTitle'],
          message: 'Please Enter the Identification Title',
        })
      }

      if (row.assignedDate && row.validTill && row.validTill < row.assignedDate) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'validTill'],
          message: '"Valid till" cannot be before the assigned date',
        })
      }
    })
  }),
})

export type EmployeeAssetListFormValues = z.infer<typeof employeeAssetListSchema>

export const employeeAssetResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number().nullish(),
  asset_id: z.number().nullish(),
  asset_name: z.string().nullish(),
  /** Null on every handout written before variants existed — not an error. */
  variant_id: z.number().nullish(),
  /** Resolved by the API, so naming the variant costs no second call. */
  variant_name: z.string().nullish(),
  /**
   * Whether this row is holding a unit RIGHT NOW — the truth, not the status. A
   * consumable reads `RETURNED` and `stock_held: true` at once, quite correctly.
   */
  stock_held: z.boolean().nullish(),
  assigned_date: z.string().nullish(),
  valid_till: z.string().nullish(),
  status: z.string().nullish(),
  remarks: z.string().nullish(),
  identification_title: z.string().nullish(),
  identification_value: z.string().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeAssetResponse = z.infer<typeof employeeAssetResponseSchema>

export const employeeAssetListResponseSchema = z.object({
  items: z.array(employeeAssetResponseSchema),
  total: z.number(),
})

export interface EmployeeAssetPayload {
  asset_id: number
  /** Nullable on a PATCH: `null` detaches the variant and releases the unit. */
  variant_id: number | null
  status: string
  assigned_date: string | null
  valid_till: string | null
  remarks: string | null
  /**
   * Both or neither — the API checks the pair as the row will stand after the
   * write. Always sent together (the form submits the whole row), so a PATCH
   * with both `null` clears it.
   */
  identification_title: string | null
  identification_value: string | null
}

/* ── Step 8 — transfers ──────────────────────────────────────────────────── */

/**
 * A transfer: the leaving details that close the current posting plus the full
 * terms of the new one. The destination company is picked directly — the API's
 * `transfer_type` is derived from whether it differs from the company being
 * left, so there is no separate "kind of move" question to answer.
 */
export const employeeTransferSchema = z
  .object({
    leavingDate: z.string().trim().min(1, 'Please Select the Leaving Date'),
    leavingReason: z
      .string()
      .trim()
      .min(1, 'Please Enter the Leaving Reason')
      .max(500, 'Cannot Exceed 500 Characters'),

    companyId: z.string().trim().min(1, 'Please Select the Company'),

    branchId: z.string(),
    departmentId: z.string(),
    designationId: z.string().trim().min(1, 'Please Select a Designation'),
    grade: z.string().trim().min(1, 'Please Select a Grade'),
    employmentType: z.string().trim().min(1, 'Please Select an Employment Type'),
    contractPeriod: z.string(),
    contractPeriodType: z.string(),
    joiningDate: z.string().trim().min(1, 'Please Select the New Joining Date'),
    confirmationDate: z.string().trim().min(1, 'Please Select the Confirmation Date'),
    renewalDate: z.string(),
  })
  // The new posting has to start after the old one closed, never on the same day.
  .refine((v) => !v.leavingDate || !v.joiningDate || v.joiningDate > v.leavingDate, {
    path: ['joiningDate'],
    message: 'The New Joining Date Must Be After the Leaving Date',
  })
  .refine((v) => !v.joiningDate || !v.confirmationDate || v.confirmationDate >= v.joiningDate, {
    path: ['confirmationDate'],
    message: 'Confirmation Date Cannot Be Before the Joining Date',
  })
  .refine(
    (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriod.trim() !== '',
    { path: ['contractPeriod'], message: 'Please Enter the Contract Period' },
  )
  .refine(
    (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriodType.trim() !== '',
    { path: ['contractPeriodType'], message: 'Please Select the Contract Period Unit' },
  )
  .refine((v) => !v.joiningDate || !v.renewalDate || v.renewalDate >= v.joiningDate, {
    path: ['renewalDate'],
    message: 'Renewal Date Cannot Be Before the Joining Date',
  })

export type EmployeeTransferFormValues = z.infer<typeof employeeTransferSchema>

/**
 * The restricted edit of the latest posting — a correction, not a move: no
 * leaving details and nothing being closed.
 *
 * The three dates aren't asked for either: the dialog corrects *where* the
 * posting sits, not when it ran. They stay in the form, seeded from the record
 * and written back untouched, which is why none of them is required here — a
 * posting saved without a confirmation date would otherwise be unsubmittable
 * against a field the user can't see.
 */
export const employeeServiceEditSchema = z
  .object({
    branchId: z.string(),
    departmentId: z.string(),
    designationId: z.string().trim().min(1, 'Please Select a Designation'),
    grade: z.string().trim().min(1, 'Please Select a Grade'),
    employmentType: z.string().trim().min(1, 'Please Select an Employment Type'),
    contractPeriod: z.string(),
    contractPeriodType: z.string(),
    joiningDate: z.string(),
    confirmationDate: z.string(),
    renewalDate: z.string(),
  })
  .refine(
    (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriod.trim() !== '',
    { path: ['contractPeriod'], message: 'Please Enter the Contract Period' },
  )
  .refine(
    (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriodType.trim() !== '',
    { path: ['contractPeriodType'], message: 'Please Select the Contract Period Unit' },
  )
  .refine((v) => !v.joiningDate || !v.renewalDate || v.renewalDate >= v.joiningDate, {
    path: ['renewalDate'],
    message: 'Renewal Date Cannot Be Before the Joining Date',
  })

export type EmployeeServiceEditFormValues = z.infer<typeof employeeServiceEditSchema>

/** Closing the open posting without opening another — the employee exits. */
export const leaveServiceSchema = z.object({
  leavingDate: z.string().trim().min(1, 'Please Select the Leaving Date'),
  leavingReason: z
    .string()
    .trim()
    .min(1, 'Please Enter the Leaving Reason')
    .max(500, 'Cannot Exceed 500 Characters'),
})

export type LeaveServiceFormValues = z.infer<typeof leaveServiceSchema>

export const employeeTransferResponseSchema = z.object({
  id: z.number(),
  company_id: z.number(),
  company_name: z.string().nullish(),
  branch_id: z.number().nullish(),
  branch_name: z.string().nullish(),
  department_id: z.number().nullish(),
  department_name: z.string().nullish(),
  designation_id: z.number().nullish(),
  designation_name: z.string().nullish(),
  grade: z.string().nullish(),
  employment_type: z.string().nullish(),
  contract_period: z.number().nullish(),
  contract_period_type: z.string().nullish(),
  joining_date: z.string().nullish(),
  leaving_date: z.string().nullish(),
  is_current: z.boolean().nullish(),
  is_latest: z.boolean().nullish(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeTransferResponse = z.infer<typeof employeeTransferResponseSchema>

export const employeeTransferListResponseSchema = z.object({
  items: z.array(employeeTransferResponseSchema),
  total: z.number(),
})

export const employeeServiceDetailResponseSchema = z.object({
  id: z.number(),
  company_id: z.number(),
  company_name: z.string().nullish(),
  branch_id: z.number().nullish(),
  branch_name: z.string().nullish(),
  department_id: z.number().nullish(),
  department_name: z.string().nullish(),
  designation_id: z.number().nullish(),
  designation_name: z.string().nullish(),
  grade: z.string().nullish(),
  employment_type: z.string().nullish(),
  contract_period: z.number().nullish(),
  contract_period_type: z.string().nullish(),
  joining_date: z.string().nullish(),
  confirmation_date: z.string().nullish(),
  renewal_date: z.string().nullish(),
  leaving_date: z.string().nullish(),
  leaving_reason: z.string().nullish(),
  is_current: z.boolean().nullish(),
  is_latest: z.boolean().nullish(),
  is_police_verified: z.boolean().nullish(),
  is_stamp_agreement: z.boolean().nullish(),
})

export const employeeTransferWageStructureResponseSchema = z.object({
  /** Which wage is in force for the posting — `null` when there is none. */
  source: z.enum(['EMPLOYEE', 'DESIGNATION']).nullish(),
  /** Set when `source` is `EMPLOYEE`. */
  employee_wage_id: z.number().nullish(),
  /** Set only when `source` is `DESIGNATION`. */
  designation_wage_structure_id: z.number().nullish(),
  salary_type: z.string().nullish(),
  basic_pay: z.number().nullish(),
  wages_per_day: z.number().nullish(),
  is_pf_act_applicable: z.boolean().nullish(),
  is_esic_act_applicable: z.boolean().nullish(),
  is_pt_act_applicable: z.boolean().nullish(),
  is_lwf_act_applicable: z.boolean().nullish(),
  is_overtime_applicable: z.boolean().nullish(),
  is_tds_act_applicable: z.boolean().nullish(),
  weekly_off: z.string().nullish(),
  is_disability: z.boolean().nullish(),
})

/** What every step 8 read and write answers with. */
export const employeeTransferDetailResponseSchema = z.object({
  wage_structure: employeeTransferWageStructureResponseSchema,
  service_detail: employeeServiceDetailResponseSchema,
})

export type EmployeeTransferDetailResponse = z.infer<
  typeof employeeTransferDetailResponseSchema
>

export interface EmployeeTransferPayload {
  leaving_date: string
  leaving_reason: string
  transfer_type: 'company' | 'branch'
  new_company_id?: number
  branch_id: number | null
  department_id: number | null
  designation_id: number
  grade: string
  employment_type: string
  contract_period: number | null
  contract_period_type?: string
  joining_date: string
  confirmation_date: string
  renewal_date: string | null
}

export interface EmployeeServiceEditPayload {
  branch_id: number | null
  department_id: number | null
  designation_id: number
  grade: string
  employment_type: string
  contract_period: number | null
  contract_period_type?: string
  joining_date: string
  confirmation_date: string
  renewal_date: string | null
}

export interface LeaveServicePayload {
  leaving_date: string
  leaving_reason: string
}

/* ── Step 8 — rejoin ─────────────────────────────────────────────────────── */

/**
 * GET /user/employees/:id/rejoin — whether a de-active employee may start a new
 * spell of service, and where. `companies` is the Company dropdown (earlier
 * companies the caller can reach, newest leaving first) and is `[]` when
 * `can_rejoin` is false; `reason` is then a ready-to-show sentence.
 */
export const employeeRejoinEligibilityResponseSchema = z.object({
  can_rejoin: z.boolean(),
  reason: z.string().nullish(),
  last_leaving_date: z.string().nullish(),
  companies: z.array(
    z.object({
      company_id: z.number(),
      company_name: z.string().nullish(),
      last_leaving_date: z.string().nullish(),
    }),
  ),
})

export type EmployeeRejoinEligibilityResponse = z.infer<
  typeof employeeRejoinEligibilityResponseSchema
>

/**
 * The rejoin form — "the new posting" alone: nothing is being closed. The
 * joining date must fall AFTER the last posting ended, so the floor is passed
 * in from the eligibility read.
 */
export const employeeRejoinSchema = (lastLeavingDate: string) =>
  z
    .object({
      companyId: z.string().trim().min(1, 'Please Select the Company'),
      branchId: z.string(),
      departmentId: z.string(),
      designationId: z.string().trim().min(1, 'Please Select a Designation'),
      grade: z.string().trim().min(1, 'Please Select a Grade'),
      employmentType: z.string().trim().min(1, 'Please Select an Employment Type'),
      contractPeriod: z.string(),
      contractPeriodType: z.string(),
      joiningDate: z.string().trim().min(1, 'Please Select the Joining Date'),
      confirmationDate: z.string().trim().min(1, 'Please Select the Confirmation Date'),
      renewalDate: z.string(),
    })
    .refine((v) => !lastLeavingDate || !v.joiningDate || v.joiningDate > lastLeavingDate, {
      path: ['joiningDate'],
      message: 'The Joining Date Must Be After the Previous Posting Ended',
    })
    .refine((v) => !v.joiningDate || !v.confirmationDate || v.confirmationDate >= v.joiningDate, {
      path: ['confirmationDate'],
      message: 'Confirmation Date Cannot Be Before the Joining Date',
    })
    .refine(
      (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriod.trim() !== '',
      { path: ['contractPeriod'], message: 'Please Enter the Contract Period' },
    )
    .refine(
      (v) => v.employmentType === PERMANENT_EMPLOYMENT_TYPE || v.contractPeriodType.trim() !== '',
      { path: ['contractPeriodType'], message: 'Please Select the Contract Period Unit' },
    )
    .refine((v) => !v.joiningDate || !v.renewalDate || v.renewalDate >= v.joiningDate, {
      path: ['renewalDate'],
      message: 'Renewal Date Cannot Be Before the Joining Date',
    })

export type EmployeeRejoinFormValues = z.infer<ReturnType<typeof employeeRejoinSchema>>

/** POST /user/employees/:id/rejoin — the contract pair only on a contractual posting. */
export interface EmployeeRejoinPayload {
  company_id: number
  branch_id: number | null
  department_id: number | null
  designation_id: number
  grade: string
  employment_type: string
  contract_period?: number | null
  contract_period_type?: string
  joining_date: string
  confirmation_date: string
  renewal_date: string | null
}

/* ── Step 9 — shift & roster ─────────────────────────────────────────────── */

/**
 * Put the employee on a shift from a date.
 *
 * Both cases go through this one form, and which one is meant is read off the
 * mode: a shift, or NO shift — the latter being how an assignment ends ("back to
 * the department or company default from this date"). The API takes the absence
 * of `shift_id` as that instruction, so "default" is a deliberate choice on the
 * form rather than an empty one.
 */
export const employeeShiftAssignmentSchema = z
  .object({
    /** Which kind of assignment is being written. */
    mode: z.enum(['shift', 'default']),
    /** A shift id as the dropdown's string; empty in the "default" mode. */
    shiftId: z.string().trim(),
    effectiveDate: z
      .string()
      .trim()
      .min(1, 'Effective Date Is Required')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a Date as YYYY-MM-DD'),
  })
  .superRefine((values, ctx) => {
    if (values.mode === 'shift' && !values.shiftId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['shiftId'],
        message: 'Pick the Shift to Assign',
      })
    }
  })

export type EmployeeShiftAssignmentFormValues = z.infer<
  typeof employeeShiftAssignmentSchema
>

/** Override the employee's shift for one date. Both fields are required. */
export const employeeRosterSchema = z.object({
  workDate: z
    .string()
    .trim()
    .min(1, 'Date Is Required')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a Date as YYYY-MM-DD'),
  shiftId: z.string().trim().min(1, 'Pick the Shift for This Date'),
})

export type EmployeeRosterFormValues = z.infer<typeof employeeRosterSchema>

/** One entry of the assignment timeline as the API returns it. */
export const employeeShiftAssignmentResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number(),
  employee_service_id: z.number(),
  shift_id: z.number().nullish(),
  shift_name: z.string().nullish(),
  effective_date: z.string(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeShiftAssignmentResponse = z.infer<
  typeof employeeShiftAssignmentResponseSchema
>

/** `GET /user/employees/:id/shifts` — the whole timeline, newest first. */
export const employeeShiftAssignmentsResponseSchema = z.object({
  items: z.array(employeeShiftAssignmentResponseSchema),
  total: z.number(),
})

/** One roster override as the API returns it. */
export const employeeRosterEntryResponseSchema = z.object({
  id: z.number(),
  employee_id: z.number(),
  employee_service_id: z.number(),
  work_date: z.string(),
  /** Typed nullable by the API; in practice never null in the roster list. */
  shift_id: z.number().nullish(),
  shift_name: z.string().nullish(),
  /** The Off-Day Schedule's decision for the date — `null` leaves it to the policy. */
  is_week_off: z.boolean().nullish(),
  source_type: z.string(),
  created_at: z.string().nullish(),
  created_by_name: z.string().nullish(),
  updated_at: z.string().nullish(),
  updated_by_name: z.string().nullish(),
})

export type EmployeeRosterEntryResponse = z.infer<
  typeof employeeRosterEntryResponseSchema
>

/** `GET /user/employees/:id/roster` — one page of overrides inside a window. */
export const employeeRosterResponseSchema = z.object({
  items: z.array(employeeRosterEntryResponseSchema),
  total: z.number(),
})

/**
 * `GET /user/employees/:id/shift` — the resolved shift for one date.
 *
 * The nested shift is the full record, so it's parsed with the shift master's own
 * response schema rather than a copy of it. `source` is left as a plain string and
 * narrowed by the mapper: an unfamiliar link in the chain shouldn't fail the page.
 */
export const employeeShiftOnDayResponseSchema = z.object({
  day: z.string(),
  shift: shiftResponseSchema.nullable(),
  source: z.string().nullish(),
  is_week_off: z.boolean(),
  /**
   * Set only under a FLEXIBLE week-off policy, and when it is set neither
   * `is_week_off` nor an empty weekday list means "nothing is off" — the employee
   * simply hasn't taken their day yet.
   */
  weekoff_flexible_days: z.number().nullish(),
})

export type EmployeeShiftOnDayResponse = z.infer<
  typeof employeeShiftOnDayResponseSchema
>

/**
 * The assignment body. Sending NO shift is the meaningful way to end an
 * assignment, so `shift_id` is nullable — and `null` travels rather than the key
 * being dropped, to say it outright.
 */
export interface EmployeeShiftAssignmentPayload {
  shift_id: number | null
  effective_date: string
}

/** The roster body — re-posting the same date replaces its entry. */
export interface EmployeeRosterPayload {
  work_date: string
  shift_id: number
}
