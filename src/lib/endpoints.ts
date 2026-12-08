/**
 * Centralised REST endpoint paths. Feature `api/` layers reference these
 * instead of hard-coding URL strings, so a path only ever changes in one place.
 * Paths are relative to `apiClient`'s baseURL (see `env.VITE_APP_API_URL`), and
 * every tenant route on this API is namespaced under `/user` — the public
 * routes (`CONFIG`) sit at the root instead.
 *
 * Nothing is documented in place: request/response shapes, scoping rules and
 * flow notes for every group below live in `endpoints.reference.ts`.
 */
export const endpoints = {
  CONFIG: {
    GET: '/config',
  },
  AUTH: {
    LOGIN: '/user/auth/login',
    REFRESH_TOKEN: '/user/auth/refresh',
    LOGOUT: '/user/auth/logout',
    SELECT_COMPANY: '/user/auth/select-company',
    VERIFY_EMAIL: '/user/auth/verify-email',
    RESEND_EMAIL_OTP: '/user/auth/resend-email-otp',
    VERIFY_LOGIN_OTP: '/user/auth/verify-login-otp',
  },
  ME: {
    GET: '/user/me',
    /** Edit the caller's own name / email / mobile — answers the `GET` body. */
    PATCH: '/user/me',
    PROFILE_PHOTO_PRESIGN: '/user/me/profile-photo/presign',
    /** `{ profile_photo: key | null }` — store (or clear) the presigned key. */
    PROFILE_PHOTO: '/user/me/profile-photo',
    COMPANIES: '/user/my/companies',
    VERIFY_PASSWORD: '/user/me/verify-password',
    TWO_FACTOR_ENABLE: '/user/me/two-factor/enable',
    TWO_FACTOR_DISABLE: '/user/me/two-factor/disable',
    MY_ROLE: '/user/my-role',
  },
  /**
   * The tenant dashboard — six read-only panels, all gated on `dashboard:read`
   * and all taking the SAME population filter, so the numbers on one screen
   * reconcile against each other.
   */
  DASHBOARD: {
    SUMMARY: '/user/dashboard/summary',
    SERIES: '/user/dashboard/series',
    BREAKDOWN: '/user/dashboard/breakdown',
    RADAR: '/user/dashboard/radar',
    HEATMAP: '/user/dashboard/heatmap',
    ATTENTION: '/user/dashboard/attention',
    /** Companies with no holidays yet for the coming (or current) accounting year. */
    HOLIDAY_REMINDER: '/user/dashboard/holiday-reminder',
  },
  ROLES: {
    LIST: '/user/roles',
    POST: '/user/roles',
    GET: (id: number) => `/user/roles/${id}`,
    PATCH: (id: number) => `/user/roles/${id}`,
    DELETE: (id: number) => `/user/roles/${id}`,
    ASSIGNABLE_PERMISSIONS: '/user/roles/assignable-permissions',
    ASSIGN: '/user/roles/assign',
  },
  ADMIN_USERS: {
    LIST: '/user/admin-users',
    POST: '/user/admin-users',
    GET: (id: number) => `/user/admin-users/${id}`,
    PATCH: (id: number) => `/user/admin-users/${id}`,
    DELETE: (id: number) => `/user/admin-users/${id}`,
    ASSIGNABLE_ROLES: '/user/admin-users/assignable-roles',
  },
  TALK_CREDENTIALS: {
    LIST: '/user/talk-credentials',
    POST: '/user/talk-credentials',
    GET: (id: number) => `/user/talk-credentials/${id}`,
    PATCH: (id: number) => `/user/talk-credentials/${id}`,
    DELETE: (id: number) => `/user/talk-credentials/${id}`,
  },
  /**
   * Talk monitoring — the owner's read-only window onto the account's chats.
   * Three reads, one per pane of the screen: the people who have a Talk
   * identity, one person's conversations, and one conversation's messages.
   */
  TALK_MONITORING: {
    PEOPLE: '/user/talk/monitoring/people',
    CHATS: (talkUserId: number) => `/user/talk/monitoring/people/${talkUserId}/chats`,
    MESSAGES: (talkUserId: number, chatId: number) =>
      `/user/talk/monitoring/people/${talkUserId}/chats/${chatId}/messages`,
  },
  BILLING: {
    PLANS: '/user/plans',
    SUBSCRIPTION: '/user/subscription',
    /** POST — open a subscription on a plan; answers with a payment order. */
    SUBSCRIBE: '/user/subscriptions',
    /** GET — every plan this account has bought, newest first (paged). */
    HISTORY: '/user/subscriptions',
    /** GET — one purchase's invoice as raw PDF bytes (by SUBSCRIPTION id). */
    INVOICE: (id: number) => `/user/subscriptions/${id}/invoice`,
    /** POST — price a plan switch; writes nothing. */
    SWITCH_PREVIEW: '/user/subscriptions/switch/preview',
    /** POST — apply a switch · DELETE — cancel a booked `next_renewal` one. */
    SWITCH: '/user/subscriptions/switch',
    /** GET — the stored-credit balance and its ledger (paged). */
    CREDITS: '/user/billing/credits',
    /** POST — ask the super admin for a switch · GET — request history (paged). */
    SWITCH_REQUESTS: '/user/subscriptions/switch-requests',
    /** GET — the one pending request or null · DELETE — withdraw it. */
    SWITCH_REQUEST_PENDING: '/user/subscriptions/switch-requests/pending',
  },
  IP_ADDRESSES: {
    LIST: '/user/ip-addresses',
    POST: '/user/ip-addresses',
    GET: (id: number) => `/user/ip-addresses/${id}`,
    PATCH: (id: number) => `/user/ip-addresses/${id}`,
    DELETE: (id: number) => `/user/ip-addresses/${id}`,
    MODE: '/user/ip-addresses/mode',
  },
  /**
   * Administration → Geo-fence. `GET`/`PUT` on the root read and save ONE fence —
   * a department's when `department_id` is set, the company's otherwise.
   * `DEPARTMENTS` is the read-only, paged overview of every department's fence.
   */
  GEO_FENCE: {
    ROOT: '/user/geo-fence',
    DEPARTMENTS: '/user/geo-fence/departments',
  },
  /** Administration → Settings — one row of switches per company. */
  COMPANY_SETTINGS: '/user/company-settings',
  /** Administration → Settings — the dated history of every booked change. */
  COMPANY_SETTING_CHANGES: {
    LIST: '/user/company-settings/changes',
    DELETE: (id: number) => `/user/company-settings/changes/${id}`,
  },
  /**
   * Administration → Settings → Image Retention — how long punch selfies are
   * kept. GET / PUT answer the whole screen; a company PUT answers its one row.
   */
  ATTENDANCE_IMAGE_RETENTION: {
    ROOT: '/user/attendance-image-retention',
    COMPANY: (companyId: number) => `/user/attendance-image-retention/companies/${companyId}`,
  },
  /**
   * The signed-in user's own inbox — no permission code, every user reaches
   * only their own. `DEVICES` registers this browser for FCM web push; its
   * DELETE takes the token in the BODY (an FCM token contains `:`).
   */
  NOTIFICATIONS: {
    LIST: '/user/notifications',
    UNREAD_COUNT: '/user/notifications/unread-count',
    READ: (id: number) => `/user/notifications/${id}/read`,
    READ_ALL: '/user/notifications/read-all',
    PREFERENCES: '/user/notifications/preferences',
    DEVICES: '/user/notifications/devices',
  },
  SUPPORT_TICKETS: {
    LIST: '/user/support/tickets',
    POST: '/user/support/tickets',
    GET: (id: number) => `/user/support/tickets/${id}`,
    PATCH: (id: number) => `/user/support/tickets/${id}`,
    REOPEN: (id: number) => `/user/support/tickets/${id}/reopen`,
    CLOSE: (id: number) => `/user/support/tickets/${id}/close`,
  },
  /** Each desk's sub-categories (`?ticket_type=`) — read-only here, the platform owns the list. */
  SUPPORT_SUB_CATEGORIES: {
    LIST: '/user/support-sub-categories',
  },
  EMPLOYEE_SUPPORT_TICKETS: {
    LIST: '/user/employee-support-tickets',
    SUMMARY: '/user/employee-support-tickets/summary',
    GET: (id: number) => `/user/employee-support-tickets/${id}`,
    MESSAGES: (id: number) => `/user/employee-support-tickets/${id}/messages`,
    STATUS: (id: number) => `/user/employee-support-tickets/${id}/status`,
    /** Hand a ticket to a colleague, or release it back to the unassigned queue. */
    ASSIGNEE: (id: number) => `/user/employee-support-tickets/${id}/assignee`,
    /** The stretches behind `active_work_seconds` — unpaged, oldest first. */
    WORK_SESSIONS: (id: number) => `/user/employee-support-tickets/${id}/work-sessions`,
  },
  COMPANIES: {
    LIST: '/user/companies',
    POST: '/user/companies',
    GET: (id: number) => `/user/companies/${id}`,
    PATCH: (id: number) => `/user/companies/${id}`,
    DELETE: (id: number) => `/user/companies/${id}`,
    /** The plan's company allowance vs. companies already created. */
    LIMIT: '/user/companies/limit',
  },
  BRANCHES: {
    LIST: '/user/branches',
    POST: '/user/branches',
    GET: (id: number) => `/user/branches/${id}`,
    PATCH: (id: number) => `/user/branches/${id}`,
    DELETE: (id: number) => `/user/branches/${id}`,
  },
  ACT_REGISTRATIONS: {
    LIST: '/user/act-registrations',
    POST: '/user/act-registrations',
    GET: (id: number) => `/user/act-registrations/${id}`,
    PATCH: (id: number) => `/user/act-registrations/${id}`,
  },
  PF_RATES: {
    LIST: '/user/pf-rates',
    POST: '/user/pf-rates',
    GET: (id: number) => `/user/pf-rates/${id}`,
    PATCH: (id: number) => `/user/pf-rates/${id}`,
    DELETE: (id: number) => `/user/pf-rates/${id}`,
  },
  ESIC_RATES: {
    LIST: '/user/esic-rates',
    POST: '/user/esic-rates',
    GET: (id: number) => `/user/esic-rates/${id}`,
    PATCH: (id: number) => `/user/esic-rates/${id}`,
    DELETE: (id: number) => `/user/esic-rates/${id}`,
  },
  PT_RATES: {
    LIST: '/user/pt-rates',
    POST: '/user/pt-rates',
    GET: (id: number) => `/user/pt-rates/${id}`,
    PATCH: (id: number) => `/user/pt-rates/${id}`,
    DELETE: (id: number) => `/user/pt-rates/${id}`,
  },
  LWF_RATES: {
    LIST: '/user/lwf-rates',
    POST: '/user/lwf-rates',
    GET: (id: number) => `/user/lwf-rates/${id}`,
    PATCH: (id: number) => `/user/lwf-rates/${id}`,
    DELETE: (id: number) => `/user/lwf-rates/${id}`,
  },
  OFFICE_ADDRESSES: {
    LIST: '/user/office-addresses',
    POST: '/user/office-addresses',
    GET: (id: number) => `/user/office-addresses/${id}`,
    PATCH: (id: number) => `/user/office-addresses/${id}`,
    DELETE: (id: number) => `/user/office-addresses/${id}`,
  },
  DEPARTMENTS: {
    LIST: '/user/departments',
    POST: '/user/departments',
    GET: (id: number) => `/user/departments/${id}`,
    PATCH: (id: number) => `/user/departments/${id}`,
    DELETE: (id: number) => `/user/departments/${id}`,
  },
  SHIFTS: {
    LIST: '/user/shifts',
    POST: '/user/shifts',
    GET: (id: number) => `/user/shifts/${id}`,
    PATCH: (id: number) => `/user/shifts/${id}`,
    DELETE: (id: number) => `/user/shifts/${id}`,
    /** The dated versions of one shift's rules, newest first. */
    HISTORY: (id: number) => `/user/shifts/${id}/history`,
    SET_DEFAULT: (id: number) => `/user/shifts/${id}/set-default`,
    CLEAR_DEFAULT: '/user/shifts/clear-default',
  },
  /** Off-Day Schedule — the date-by-date off / working grid per employee. */
  SHIFT_SCHEDULES: {
    LIST: '/user/shift-schedules',
    GENERATE: '/user/shift-schedules/generate',
    EMPLOYEE: (employeeId: number) => `/user/shift-schedules/employees/${employeeId}`,
    DAY: (employeeId: number, date: string) =>
      `/user/shift-schedules/employees/${employeeId}/days/${date}`,
  },
  WEEKOFF_POLICIES: {
    LIST: '/user/weekoff-policies',
    POST: '/user/weekoff-policies',
    GET: (id: number) => `/user/weekoff-policies/${id}`,
    PATCH: (id: number) => `/user/weekoff-policies/${id}`,
    DELETE: (id: number) => `/user/weekoff-policies/${id}`,
    SET_DEFAULT: (id: number) => `/user/weekoff-policies/${id}/set-default`,
    CLEAR_DEFAULT: '/user/weekoff-policies/clear-default',
  },
  DESIGNATIONS: {
    LIST: '/user/designations',
    POST: '/user/designations',
    GET: (id: number) => `/user/designations/${id}`,
    PATCH: (id: number) => `/user/designations/${id}`,
    DELETE: (id: number) => `/user/designations/${id}`,
    WAGE_STRUCTURES: (id: number) => `/user/designations/${id}/wage-structures`,
    WAGE_STRUCTURE: (id: number, wageStructureId: number) =>
      `/user/designations/${id}/wage-structures/${wageStructureId}`,
    BULK_WAGE_GRID: '/user/designations/wage-structures',
    BULK_WAGE_HISTORY: '/user/designations/wage-structures/history',
    BULK_UPDATE: '/user/designations/bulk-update',
    /**
     * The designation's standing paid-allowance policy — no year, applying to
     * everyone in the role, and the normal home of an allowance. `PUT` is a
     * WHOLE-LIST REPLACE, like the employee grant above.
     */
    LEAVE_QUOTAS: (id: number) => `/user/designations/${id}/leave-quotas`,
  },
  LEAVE_TYPES: {
    LIST: '/user/leave-types',
    POST: '/user/leave-types',
    GET: (id: number) => `/user/leave-types/${id}`,
    PATCH: (id: number) => `/user/leave-types/${id}`,
    DELETE: (id: number) => `/user/leave-types/${id}`,
  },
  HOLIDAYS: {
    LIST: '/user/holidays',
    POST: '/user/holidays',
    /** Adds a whole accounting year's holidays in one all-or-nothing save. */
    ACCOUNTING_YEAR: '/user/holidays/accounting-year',
    GET: (id: number) => `/user/holidays/${id}`,
    PATCH: (id: number) => `/user/holidays/${id}`,
    DELETE: (id: number) => `/user/holidays/${id}`,
  },
  PAY_COMPONENTS: {
    LIST: '/user/pay-components',
    POST: '/user/pay-components',
    GET: (id: number) => `/user/pay-components/${id}`,
    PATCH: (id: number) => `/user/pay-components/${id}`,
    DELETE: (id: number) => `/user/pay-components/${id}`,
  },
  ASSETS: {
    LIST: '/user/assets',
    POST: '/user/assets',
    GET: (id: number) => `/user/assets/${id}`,
    PATCH: (id: number) => `/user/assets/${id}`,
    DELETE: (id: number) => `/user/assets/${id}`,
    /** Refill / write off the asset's OWN stock — only while it has no variants. */
    STOCK: (id: number) => `/user/assets/${id}/stock`,
    /**
     * The asset's WHOLE ledger — its own lines and its variants'. One history,
     * so an asset that later grew variants keeps the story of what it did
     * before them.
     */
    MOVEMENTS: (id: number) => `/user/assets/${id}/stock-movements`,
  },
  /**
   * Asset variants — the countable thing one level below an asset, and the
   * stock ledger that follows it.
   *
   * A variant is ONLY ever addressed through its asset: `/user/asset-variants/12`
   * does not exist, and a real variant id under the wrong `assetId` answers 404
   * rather than 403. That's why every path here takes both ids.
   */
  ASSET_VARIANTS: {
    LIST: (assetId: number) => `/user/assets/${assetId}/variants`,
    POST: (assetId: number) => `/user/assets/${assetId}/variants`,
    GET: (assetId: number, id: number) => `/user/assets/${assetId}/variants/${id}`,
    PATCH: (assetId: number, id: number) => `/user/assets/${assetId}/variants/${id}`,
    DELETE: (assetId: number, id: number) => `/user/assets/${assetId}/variants/${id}`,
    /** POST a signed `change` to refill or write off stock. */
    STOCK: (assetId: number, id: number) => `/user/assets/${assetId}/variants/${id}/stock`,
    /** The ledger — every line that moved this variant's balance. */
    MOVEMENTS: (assetId: number, id: number) =>
      `/user/assets/${assetId}/variants/${id}/stock-movements`,
  },
  DOCUMENT_TYPES: {
    LIST: '/user/document-types',
    POST: '/user/document-types',
    GET: (id: number) => `/user/document-types/${id}`,
    PATCH: (id: number) => `/user/document-types/${id}`,
    DELETE: (id: number) => `/user/document-types/${id}`,
  },
  DOCUMENTS: {
    LIST: '/user/documents',
    POST: '/user/documents',
    GET: (id: number) => `/user/documents/${id}`,
    PATCH: (id: number) => `/user/documents/${id}`,
    DELETE: (id: number) => `/user/documents/${id}`,
  },
  /**
   * Employee Permissions — which employee-app screens each employee keeps. The
   * subscription grants every employee the whole employee-app catalog; this
   * screen only takes codes AWAY. Reads need `employees:read`, the save
   * `employees:update`. `PUT` replaces the listed employees' removals outright.
   */
  EMPLOYEE_PERMISSIONS: {
    CATALOG: '/user/employee-permissions/catalog',
    DESIGNATIONS: '/user/employee-permissions/designations',
    EMPLOYEES: '/user/employee-permissions/employees',
    PUT: '/user/employee-permissions',
  },
  EMPLOYEES: {
    LIST: '/user/employees',
    /**
     * The picker list — id/name/mobile/email only, across EVERY company of the
     * account, so it takes no `company_id`. `LIST` above is the register's grid.
     */
    PICKER: '/user/employees/list',
    POST: '/user/employees',
    GET: (id: number) => `/user/employees/${id}`,
    PATCH: (id: number) => `/user/employees/${id}`,
    /** Soft delete — frees the plan seat, primary mobile and code; 204. */
    DELETE: (id: number) => `/user/employees/${id}`,
    DELETE_FACE: (id: number) => `/user/employees/${id}/face`,
    /**
     * The per-employee "Geo-fence" switch — whether the employee app makes them
     * punch inside their company/department's fence. `PUT` flips it alone
     * (`employees:update`); it doesn't draw the fence, which is `GEO_FENCE`.
     */
    GEO_FENCE: (id: number) => `/user/employees/${id}/geo-fence`,
    KYC: (id: number) => `/user/employees/${id}/kyc`,
    WAGE_STRUCTURE: (id: number) => `/user/employees/${id}/wage-structure`,
    /**
     * The employee's OWN wage — the override that outranks the designation's
     * template. `GET` answers both candidates and which one won; `POST` puts the
     * employee on their own terms from a month onward, and each version is
     * corrected or withdrawn through `WAGE_VERSION`.
     */
    WAGE: (id: number) => `/user/employees/${id}/wage`,
    WAGE_VERSION: (id: number, wageId: number) =>
      `/user/employees/${id}/wage/${wageId}`,
    /**
     * The per-YEAR paid-allowance grant for one employee — the top tier of the
     * quota lookup, overriding their designation's standing policy. `PUT` is a
     * WHOLE-LIST REPLACE: a leave type left out of `rows` is cleared, and falls
     * back to the designation.
     */
    LEAVE_QUOTAS: (id: number) => `/user/employees/${id}/leave-quotas`,
    FAMILY: (id: number) => `/user/employees/${id}/family`,
    FAMILY_MEMBER: (id: number, memberId: number) =>
      `/user/employees/${id}/family/${memberId}`,
    EDUCATIONS: (id: number) => `/user/employees/${id}/educations`,
    EDUCATION: (id: number, educationId: number) =>
      `/user/employees/${id}/educations/${educationId}`,
    EXPERIENCES: (id: number) => `/user/employees/${id}/experiences`,
    EXPERIENCE: (id: number, experienceId: number) =>
      `/user/employees/${id}/experiences/${experienceId}`,
    DOCUMENTS: (id: number) => `/user/employees/${id}/documents`,
    DOCUMENT: (id: number, employeeDocumentId: number) =>
      `/user/employees/${id}/documents/${employeeDocumentId}`,
    ASSETS: (id: number) => `/user/employees/${id}/assets`,
    ASSET: (id: number, employeeAssetId: number) =>
      `/user/employees/${id}/assets/${employeeAssetId}`,
    TRANSFERS: (id: number) => `/user/employees/${id}/transfers`,
    TRANSFER: (id: number, serviceId: number) =>
      `/user/employees/${id}/transfers/${serviceId}`,
    LEAVE_SERVICE: (id: number, serviceId: number) =>
      `/user/employees/${id}/transfers/${serviceId}/leave-service`,
    /** GET = may they rejoin (and where); POST = open the new spell of service. */
    REJOIN: (id: number) => `/user/employees/${id}/rejoin`,
    SHIFT_ON_DAY: (id: number) => `/user/employees/${id}/shift`,
    SHIFTS: (id: number) => `/user/employees/${id}/shifts`,
    SHIFT_ENTRY: (id: number, entryId: number) =>
      `/user/employees/${id}/shifts/${entryId}`,
    ROSTER: (id: number) => `/user/employees/${id}/roster`,
    ROSTER_ENTRY: (id: number, entryId: number) =>
      `/user/employees/${id}/roster/${entryId}`,
  },
  /**
   * Contract expiry — the CONTRACTUAL postings whose term is running out, and
   * the two actions on one of them.
   *
   * The list is its own resource (`employee-contracts`) and is read LIVE, unlike
   * `/user/dashboard/*`, which serves a nightly cube. The two actions are
   * addressed by EMPLOYEE id — the API finds the current posting itself, so no
   * `service_id` is passed.
   */
  EMPLOYEE_CONTRACTS: {
    EXPIRING: '/user/employee-contracts/expiring',
    /** POST — replace the term on the current posting. Not a transfer. */
    RENEW: (employeeId: number) => `/user/employees/${employeeId}/contract/renew`,
    /** POST — close the posting: leave service, reached from the panel. */
    COMPLETE: (employeeId: number) => `/user/employees/${employeeId}/contract/complete`,
  },
  EMPLOYEE_LEAVES: {
    LIST: '/user/employee-leaves',
    POST: '/user/employee-leaves',
    GET: (id: number) => `/user/employee-leaves/${id}`,
    PATCH: (id: number) => `/user/employee-leaves/${id}`,
    DELETE: (id: number) => `/user/employee-leaves/${id}`,
    STATUS: (id: number) => `/user/employee-leaves/${id}/status`,
    /**
     * One employee's paid-allowance ledger for a year — per leave type, plus the
     * headline. Read it before warning that a range will overflow the allowance;
     * never to BLOCK an application, which the API always accepts.
     */
    BALANCE: '/user/employee-leaves/balance',
  },
  /**
   * The account's leave approval chain — ONE ordered list of role names that
   * every company of the account follows. There is no per-level endpoint,
   * because inserting a level renumbers everything below it.
   */
  LEAVE_APPROVAL_CHAIN: {
    GET: '/user/leave-approval-chain',
    PUT: '/user/leave-approval-chain',
    /** Distinct role names across the whole account — the picker's options. */
    ROLES: '/user/leave-approval-chain/roles',
  },
  SALARY: {
    REGISTER: '/user/salary/register',
    REPORT: '/user/salary/report',
    BULK_SAVE: '/user/salary/bulk-save',
    BULK_DELETE: '/user/salary/bulk-delete',
    IMPORTS: '/user/salary/imports',
    IMPORT_TEMPLATE: '/user/salary/exports/import-template',
    PAYMENTS: '/user/salary/payments',
    PAYMENT_HISTORY: '/user/salary/payments/history',
    PAYMENT: (id: number) => `/user/salary/payments/history/${id}`,
    BANK_TRANSFER_SHEET: '/user/salary/exports/bank-transfer-sheet',
  },
  BONUS_ESTIMATION: {
    BASE: '/user/bonus-estimation',
    ESTIMATE: '/user/bonus-estimation/estimate',
    SAVED: '/user/bonus-estimation/saved',
  },
  SALARY_REPORTS: {
    PAY_SLIP: '/user/salary-reports/pay-slip',
    PAY_REGISTER: '/user/salary-reports/pay-register',
    GROSS_SALARY: '/user/salary-reports/gross-salary',
    PAID_SALARY: '/user/salary-reports/paid-salary',
    UNPAID_SALARY: '/user/salary-reports/unpaid-salary',
  },
  PF_REPORTS: {
    CHALLAN: '/user/pf-reports/pf-challan',
    STATEMENT: '/user/pf-reports/pf-statement',
    NEW_JOINING: '/user/pf-reports/new-joining',
    ECR: '/user/pf-reports/ecr',
  },
  ESIC_REPORTS: {
    STATEMENT: '/user/esic-reports/esic-statement',
    CHALLAN: '/user/esic-reports/esic-challan',
  },
  PT_REPORTS: {
    STATEMENT: '/user/pt-reports/pt-report',
  },
  ATTENDANCE: {
    GROUPS: '/user/attendance/groups',
    GROUP_EMPLOYEES: '/user/attendance/groups/employees',
    EMPLOYEE_DETAIL: '/user/attendance/employee-detail',
  },
  UPLOADS: {
    COMPANY_LOGO: '/user/uploads/company-logo',
    EMPLOYEE_PHOTO: '/user/uploads/employee-photo',
    EMPLOYEE_DOCUMENT: '/user/uploads/employee-document',
    LEAVE_ATTACHMENT: '/user/uploads/leave-attachment',
    SALARY_IMPORT: '/user/uploads/salary-import',
    SALARY_PAYMENT_DOCUMENT: '/user/uploads/salary-payment-document',
    SUPPORT_ATTACHMENT: '/user/uploads/support-attachment',
    /** One presign for every Office Task hand-in, run or share or progress note. */
    OFFICE_TASK_PROOF: '/user/uploads/office-task-proof',
  },
  /**
   * Office Task — SOP checklists, their assignments, project tasks, the approval
   * queue and the employee's own board. Every route is scoped to the session's
   * active company (no `company_id` anywhere), so a company switch must drop the
   * whole `officeTask` cache.
   */
  OFFICE_TASK: {
    /** The shared picker behind SOP Tasks tab 2 and the Project Task drawer. */
    EMPLOYEES: '/user/office-task/employees',
    /** Who may update an "other" person's project task for them — employees and panel users. */
    DELEGATES: '/user/office-task/delegates',
    SOP_GROUPS: {
      LIST: '/user/office-task/sop-groups',
      POST: '/user/office-task/sop-groups',
      /** Bare array, unpaged — the SOP Assignments group filter. */
      OPTIONS: '/user/office-task/sop-groups/options',
      GET: (id: number) => `/user/office-task/sop-groups/${id}`,
      PATCH: (id: number) => `/user/office-task/sop-groups/${id}`,
      DELETE: (id: number) => `/user/office-task/sop-groups/${id}`,
      ITEM: (id: number, itemId: number) => `/user/office-task/sop-groups/${id}/items/${itemId}`,
      ASSIGNEES: (id: number) => `/user/office-task/sop-groups/${id}/assignees`,
      ASSIGNEE: (id: number, assignmentId: number) =>
        `/user/office-task/sop-groups/${id}/assignees/${assignmentId}`,
    },
    SOP_ASSIGNMENTS: {
      LIST: '/user/office-task/sop-assignments',
      GET: (id: number) => `/user/office-task/sop-assignments/${id}`,
      DELETE: (id: number) => `/user/office-task/sop-assignments/${id}`,
      ITEMS: (id: number) => `/user/office-task/sop-assignments/${id}/items`,
      RUNS: (id: number) => `/user/office-task/sop-assignments/${id}/runs`,
      STOP: (id: number) => `/user/office-task/sop-assignments/${id}/stop`,
      START: (id: number) => `/user/office-task/sop-assignments/${id}/start`,
      /** A tab 2 action despite the path — gated by `sop-groups:delete`. */
      CUSTOM_TASK: (id: number, itemId: number) =>
        `/user/office-task/sop-assignments/${id}/custom-tasks/${itemId}`,
    },
    PROJECT_TASKS: {
      LIST: '/user/office-task/project-tasks',
      POST: '/user/office-task/project-tasks',
      BULK: '/user/office-task/project-tasks/bulk',
      GET: (id: number) => `/user/office-task/project-tasks/${id}`,
      PATCH: (id: number) => `/user/office-task/project-tasks/${id}`,
      DELETE: (id: number) => `/user/office-task/project-tasks/${id}`,
      PRIORITY: (id: number) => `/user/office-task/project-tasks/${id}/priority`,
      WORKS: (id: number) => `/user/office-task/project-tasks/${id}/works`,
      WORK: (id: number, workId: number) => `/user/office-task/project-tasks/${id}/works/${workId}`,
      WORK_ACTIVITY: (id: number, workId: number) =>
        `/user/office-task/project-tasks/${id}/works/${workId}/activity`,
    },
    APPROVALS: {
      SOP: '/user/office-task/approvals/sop',
      PROJECT: '/user/office-task/approvals/project',
      SOP_DECIDE: '/user/office-task/approvals/sop/decide',
      PROJECT_DECIDE: '/user/office-task/approvals/project/decide',
    },
    MY_TASKS: {
      SOP: '/user/office-task/my-tasks/sop',
      SOP_START: (id: number) => `/user/office-task/my-tasks/sop/${id}/start`,
      SOP_PAUSE: (id: number) => `/user/office-task/my-tasks/sop/${id}/pause`,
      SOP_COMPLETE: (id: number) => `/user/office-task/my-tasks/sop/${id}/complete`,
      PROJECT: '/user/office-task/my-tasks/project',
      PROJECT_START: (workId: number) => `/user/office-task/my-tasks/project/${workId}/start`,
      PROJECT_PROGRESS: (workId: number) => `/user/office-task/my-tasks/project/${workId}/progress`,
      PROJECT_COMPLETE: (workId: number) => `/user/office-task/my-tasks/project/${workId}/complete`,
      /** The active company's submission modes — which buttons the board offers. */
      SETTINGS: '/user/office-task/my-tasks/settings',
    },
    /** Task Analysis — read-only rollups; every route needs `task-analysis:list`. */
    ANALYSIS: {
      SOP: '/user/office-task/analysis/sop',
      PROJECT: '/user/office-task/analysis/project',
      SOP_EMPLOYEE: (employeeId: number) => `/user/office-task/analysis/sop/${employeeId}`,
      SOP_CHECKLISTS: (employeeId: number) => `/user/office-task/analysis/sop/${employeeId}/checklists`,
      SOP_RUNS: (employeeId: number) => `/user/office-task/analysis/sop/${employeeId}/runs`,
      PROJECT_EMPLOYEE: (employeeId: number) => `/user/office-task/analysis/project/${employeeId}`,
      PROJECT_TASKS: (employeeId: number) => `/user/office-task/analysis/project/${employeeId}/tasks`,
    },
  },
  BANKS: {
    LIST: '/user/banks',
    GET: (id: number) => `/user/banks/${id}`,
  },
  STATES: {
    LIST: '/user/states',
    GET: (id: number) => `/user/states/${id}`,
  },
  DISTRICTS: {
    LIST: '/user/districts',
    GET: (id: number) => `/user/districts/${id}`,
  },
} as const
