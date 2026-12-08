import type { PageParams } from '@/lib/pagination'

/**
 * A request's own query object, folded into its key verbatim.
 *
 * TanStack hashes keys structurally, so passing the serialised query is both the
 * identity of the cache entry and the thing the fetcher sends — they cannot drift
 * apart. Kept structural rather than importing a feature's own query type, so
 * `lib/` never depends on `features/`.
 */
type QueryParams = Readonly<Record<string, unknown>>

/**
 * Centralized query-key factory. Every TanStack Query key in the app is
 * defined here — no feature declares keys inline. Keys are `as const` so
 * they infer as readonly tuples for stable cache identity.
 *
 * A server-paged `list(params)` appends its `{ limit, offset, search }` so each
 * page caches separately; `list()` with no params is the prefix that matches
 * every page of that master — which is why mutations can keep invalidating
 * `all` and pick up all of them.
 */
export const queryKeys = {
  /**
   * Client-facing app config (the media base URL) — `features/config`. Read once
   * per session and never invalidated; it isn't tenant-scoped, so a company
   * switch leaves it alone.
   */
  config: {
    all: ['config'] as const,
    app: () => [...queryKeys.config.all, 'app'] as const,
  },
  profile: {
    all: ['profile'] as const,
    me: () => [...queryKeys.profile.all, 'me'] as const,
  },
  /**
   * The signed-in user's own role + permission codes (`GET /user/my-role`) —
   * `features/permissions`. Read once per session and cached forever: it only
   * changes when the user or the active company does, and the company switch
   * invalidates everything outside `myCompany`.
   */
  permissions: {
    all: ['permissions'] as const,
    myRole: () => [...queryKeys.permissions.all, 'my-role'] as const,
  },
  /**
   * Roles — `features/administration/role`. Roles are authored per company, so
   * the list key carries the tenant it was read for like every other master.
   *
   * `assignablePermissions` is the builder catalog: one per account, never
   * paged, and only changing when the subscription does — the query holds it for
   * the session.
   */
  role: {
    all: ['role'] as const,
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.role.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.role.all, 'list', companyId ?? 0] as const),
    detail: (id: number) => [...queryKeys.role.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-role-select`). */
    infinite: (search?: string) => [...queryKeys.role.all, 'infinite', search ?? ''] as const,
    assignablePermissions: () =>
      [...queryKeys.role.all, 'assignable-permissions'] as const,
  },
  /**
   * Admin users — `features/administration/admin-user`.
   *
   * Account-scoped: the `companyId` on the list key is the screen's FILTER, not
   * the session's tenant, and `0` means "every user of the account" (which also
   * includes the owners, who belong to no company).
   *
   * `assignableRoles` is the form's role dropdown — every role of the account
   * across all its companies, unpaged, so it's held for the session.
   */
  adminUser: {
    all: ['admin-user'] as const,
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.adminUser.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.adminUser.all, 'list', companyId ?? 0] as const),
    detail: (id: number) => [...queryKeys.adminUser.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.adminUser.all, 'infinite', companyId ?? 0, search ?? ''] as const,
    assignableRoles: () => [...queryKeys.adminUser.all, 'assignable-roles'] as const,
  },
  /**
   * Talk credentials — `features/talk/credential`.
   *
   * ACCOUNT-scoped like the admin users: the `companyId` on the list key is the
   * screen's FILTER (credentials that reach one company by either kind of
   * grant), not the session's tenant, and `0` means "every credential of the
   * account".
   */
  talkCredential: {
    all: ['talk-credential'] as const,
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.talkCredential.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.talkCredential.all, 'list', companyId ?? 0] as const),
    detail: (id: number) => [...queryKeys.talkCredential.all, 'detail', id] as const,
  },
  /**
   * Talk monitoring — `features/talk/monitoring`.
   *
   * ACCOUNT-scoped and read-only, so nothing here carries the session's tenant
   * and nothing ever invalidates it: the screen owns no mutation. One key per
   * pane, each carrying exactly what its request varies on.
   *
   * `people(search)` carries the term because the SERVER matches it; the
   * Employees / Admins segments are not in the key, because the endpoint offers
   * no filter for them and the pane cuts the matched set up itself.
   */
  talkMonitoring: {
    all: ['talk-monitoring'] as const,
    people: (search?: string) =>
      [...queryKeys.talkMonitoring.all, 'people', search ?? ''] as const,
    /**
     * One person's conversations. `type` is the pane's tab — `undefined` is the
     * All tab, which the endpoint answers by omitting the filter.
     */
    chats: (talkUserId: number, type?: string, search?: string) =>
      [
        ...queryKeys.talkMonitoring.all,
        'chats',
        talkUserId,
        type ?? 'all',
        search ?? '',
      ] as const,
    /**
     * A tab's badge count, read on its own with `limit: 1` so the two inactive
     * tabs can show a number without fetching their rows.
     */
    chatCount: (talkUserId: number, type: string, search?: string) =>
      [
        ...queryKeys.talkMonitoring.all,
        'chat-count',
        talkUserId,
        type,
        search ?? '',
      ] as const,
    /** One thread. No search term: the screen offers no in-conversation search. */
    messages: (talkUserId: number, chatId: number) =>
      [...queryKeys.talkMonitoring.all, 'messages', talkUserId, chatId] as const,
  },
  /**
   * Billing — `features/administration/billing`.
   *
   * Account-scoped, not tenant-scoped: no key here carries a company. The three
   * reads are separate because they answer different questions — what may be
   * bought, what IS bought (at its purchase-time prices), and how much of it is
   * being used.
   */
  billing: {
    all: ['billing'] as const,
    plans: () => [...queryKeys.billing.all, 'plans'] as const,
    subscription: () => [...queryKeys.billing.all, 'subscription'] as const,
    /** `GET /user/me` — the account, its subscription and its usage counts. */
    account: () => [...queryKeys.billing.all, 'account'] as const,
    /** `GET /user/subscriptions` — the purchase history, one page at a time. */
    history: (params?: PageParams) =>
      [...queryKeys.billing.all, 'history', params ?? 'all'] as const,
    /**
     * `POST /user/subscriptions/switch/preview` — read-only pricing, keyed by the
     * whole choice so every plan / term / timing combination is its own quote.
     */
    switchPreview: (choice: {
      planId: number
      isYearly: boolean
      extendType: string | null
    }) => [...queryKeys.billing.all, 'switch-preview', choice] as const,
    /** `GET /user/billing/credits` — stored credit and its ledger. */
    credits: (params?: PageParams) =>
      [...queryKeys.billing.all, 'credits', params ?? 'all'] as const,
    /** `GET /user/subscriptions/switch-requests/pending` — the open request. */
    pendingSwitchRequest: () =>
      [...queryKeys.billing.all, 'switch-requests', 'pending'] as const,
    /** `GET /user/subscriptions/switch-requests` — request history. */
    switchRequests: (params?: PageParams) =>
      [...queryKeys.billing.all, 'switch-requests', 'list', params ?? 'all'] as const,
  },
  /**
   * IP access control — `features/administration/ip-address`.
   *
   * `mode` is the company-level switch and the two list counts; it sits under
   * the same `all` prefix as the entries because adding or removing an address
   * changes those counts, so one invalidation has to refresh both.
   *
   * `type` narrows a page to one list server-side, so it's part of the list key
   * — a filtered page is its own result set, not a slice of the unfiltered one.
   */
  ipAddress: {
    all: ['ip-address'] as const,
    list: (params?: PageParams, type?: string) =>
      params
        ? ([...queryKeys.ipAddress.all, 'list', params, type ?? ''] as const)
        : ([...queryKeys.ipAddress.all, 'list'] as const),
    mode: () => [...queryKeys.ipAddress.all, 'mode'] as const,
  },
  /**
   * Administration → Geo-fence. The company, the tab (`has_fence`) and the branch
   * each pick a different result set, so all of them ride in the key; a save
   * invalidates `all`, which refreshes the summary badges along with the rows.
   */
  geoFence: {
    all: ['geo-fence'] as const,
    departments: (
      companyId: number | null,
      params: PageParams,
      filters: { branchId: number | null; hasFence: boolean | null },
    ) => [...queryKeys.geoFence.all, 'departments', companyId ?? 0, params, filters] as const,
    detail: (companyId: number | null, departmentId: number | null) =>
      [...queryKeys.geoFence.all, 'detail', companyId ?? 0, departmentId ?? 0] as const,
  },
  /** Administration → Settings — one company's switches; the company is in the key. */
  companySettings: {
    all: ['company-settings'] as const,
    detail: (companyId: number) => [...queryKeys.companySettings.all, companyId] as const,
    /** Every history page — what a save or a withdrawal invalidates. */
    changesAll: () => [...queryKeys.companySettings.all, 'changes'] as const,
    changes: (
      companyId: number,
      params: PageParams,
      filters: { settingKey?: string; status?: string },
    ) =>
      [
        ...queryKeys.companySettings.changesAll(),
        companyId,
        params,
        filters.settingKey ?? '',
        filters.status ?? '',
      ] as const,
  },
  /**
   * Administration → Settings → Image Retention — one read for the whole tab
   * (account default + every reachable company), so one key.
   */
  attendanceImageRetention: {
    all: ['attendance-image-retention'] as const,
  },
  /**
   * The signed-in user's own companies (tenants) + active selection —
   * `features/company`. Kept separate from the `company` master list below so a
   * tenant switch can invalidate everything *except* this key.
   */
  myCompany: {
    all: ['my-company'] as const,
    list: () => [...queryKeys.myCompany.all, 'list'] as const,
  },
  company: {
    all: ['company'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.company.all, 'list', params] as const)
        : ([...queryKeys.company.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.company.all, 'detail', id] as const,
    /**
     * `GET /user/companies/limit` — under `company.all`, so every create and
     * delete refreshes it along with the list.
     */
    limit: () => [...queryKeys.company.all, 'limit'] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string) =>
      [...queryKeys.company.all, 'infinite', search ?? ''] as const,
  },
  branch: {
    all: ['branch'] as const,
    /**
     * `companyId` is the tenant the page was read for. It's normally the session's
     * active company and left off, but an employee transfer to another company has
     * to list *that* company's branches — a different tenant is a different result
     * set, so it belongs in the key.
     */
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.branch.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.branch.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.branch.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.branch.all, 'infinite', companyId ?? 0, search ?? ''] as const,
  },
  /**
   * A branch's applicable acts — one row per branch, so the branch id is the
   * identity a screen reads by. `detail` is the row's own id, for the reads that
   * go straight at it.
   */
  actRegistration: {
    all: ['act-registration'] as const,
    byBranch: (branchId: number) =>
      [...queryKeys.actRegistration.all, 'branch', branchId] as const,
    detail: (id: number) => [...queryKeys.actRegistration.all, 'detail', id] as const,
  },
  department: {
    all: ['department'] as const,
    /**
     * `companyId` is the tenant the page was read for. It's normally the session's
     * active company and left off, but an employee transfer to another company has
     * to list *that* company's departments — a different tenant is a different result
     * set, so it belongs in the key.
     */
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.department.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.department.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.department.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.department.all, 'infinite', companyId ?? 0, search ?? ''] as const,
  },
  /**
   * The company's shifts — read on the Shift tab of the company screen and, as
   * a dropdown, on the department screen. `companyId` is always in the key: the
   * masters screens edit a company other than the session's active one, so the
   * tenant a page read for is part of what identifies the result set.
   */
  shift: {
    all: ['shift'] as const,
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.shift.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.shift.all, 'list', companyId ?? 0] as const),
    detail: (id: number) => [...queryKeys.shift.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.shift.all, 'infinite', companyId ?? 0, search ?? ''] as const,
    /**
     * One shift's dated versions. Its own key rather than part of the detail:
     * editing a shift appends a version, so the history is invalidated by the same
     * mutations but read only by the screen that asks for it.
     */
    history: (id: number) => [...queryKeys.shift.all, 'history', id] as const,
  },
  /**
   * Week-off policies — the master screen, plus the dropdown on the shift form
   * that points one shift at its own pattern.
   */
  weekoffPolicy: {
    all: ['weekoff-policy'] as const,
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.weekoffPolicy.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.weekoffPolicy.all, 'list', companyId ?? 0] as const),
    detail: (id: number) => [...queryKeys.weekoffPolicy.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.weekoffPolicy.all, 'infinite', companyId ?? 0, search ?? ''] as const,
  },
  /**
   * Off-Day Schedule — the grid (one page of employees over a ≤31-day window)
   * and one employee's window. The filters and page ride in the key: a different
   * branch or month is a different result set.
   */
  shiftSchedule: {
    all: ['shift-schedule'] as const,
    list: (filters: object, params: PageParams) =>
      [...queryKeys.shiftSchedule.all, 'list', filters, params] as const,
    employee: (employeeId: number, from: string, to: string) =>
      [...queryKeys.shiftSchedule.all, 'employee', employeeId, from, to] as const,
  },
  designation: {
    all: ['designation'] as const,
    /**
     * `companyId` is the tenant the page was read for. It's normally the session's
     * active company and left off, but an employee transfer to another company has
     * to list *that* company's designations — a different tenant is a different result
     * set, so it belongs in the key.
     */
    list: (params?: PageParams, companyId?: number) =>
      params
        ? ([...queryKeys.designation.all, 'list', params, companyId ?? 0] as const)
        : ([...queryKeys.designation.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.designation.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string, companyId?: number) =>
      [...queryKeys.designation.all, 'infinite', companyId ?? 0, search ?? ''] as const,
    /** Effective-dated wage structure history for one designation. */
    wageStructures: (designationId: number) =>
      [...queryKeys.designation.all, 'wage-structures', designationId] as const,
    /**
     * The bulk wage grid — every designation of one company with the version of
     * its wage structure in force. The company is the screen's own pick rather
     * than the session's, so it's always in the key.
     */
    bulkWageGrid: (companyId: number) =>
      [...queryKeys.designation.all, 'bulk-wage-grid', companyId] as const,
    /**
     * The bulk wage history — every designation of one company with every
     * version it has ever been paid on. Paged over the designations, so the page
     * params ride in the key alongside the company.
     */
    bulkWageHistory: (companyId: number, params: PageParams) =>
      [...queryKeys.designation.all, 'bulk-wage-history', companyId, params] as const,
  },
  pfRate: {
    all: ['pf-rate'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.pfRate.all, 'list', params] as const)
        : ([...queryKeys.pfRate.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.pfRate.all, 'detail', id] as const,
  },
  esicRate: {
    all: ['esic-rate'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.esicRate.all, 'list', params] as const)
        : ([...queryKeys.esicRate.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.esicRate.all, 'detail', id] as const,
  },
  ptRate: {
    all: ['pt-rate'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.ptRate.all, 'list', params] as const)
        : ([...queryKeys.ptRate.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.ptRate.all, 'detail', id] as const,
  },
  lwfRate: {
    all: ['lwf-rate'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.lwfRate.all, 'list', params] as const)
        : ([...queryKeys.lwfRate.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.lwfRate.all, 'detail', id] as const,
  },
  /**
   * All five office-address screens share `/user/office-addresses`, so they
   * share one key too — `officeFor` scopes a list to the screen reading it,
   * while `all` still invalidates every screen (a record's `office_for` can be
   * edited, which moves it between them).
   */
  officeAddress: {
    all: ['office-address'] as const,
    list: (officeFor: string, params?: PageParams) =>
      params
        ? ([...queryKeys.officeAddress.all, 'list', officeFor, params] as const)
        : ([...queryKeys.officeAddress.all, 'list', officeFor] as const),
    detail: (id: number) => [...queryKeys.officeAddress.all, 'detail', id] as const,
    /** Paged, server-searched, one `office_for` — backs the scroll-lazy dropdown. */
    infinite: (officeFor: string, search?: string) =>
      [...queryKeys.officeAddress.all, 'infinite', officeFor, search ?? ''] as const,
  },
  state: {
    all: ['state'] as const,
    /** The whole master — for resolving `state_id` to a name on a list screen. */
    list: () => [...queryKeys.state.all, 'list'] as const,
    /** Paged, server-searched — backs the scroll-lazy state dropdowns. */
    infinite: (search?: string) =>
      [...queryKeys.state.all, 'infinite', search ?? ''] as const,
    /** One state — for labelling a selection the loaded pages don't cover. */
    detail: (id: number) => [...queryKeys.state.all, 'detail', id] as const,
  },
  district: {
    all: ['district'] as const,
    /** `stateId` scopes the list to one state's districts (the cascade case). */
    list: (stateId?: number) =>
      stateId
        ? ([...queryKeys.district.all, 'list', stateId] as const)
        : ([...queryKeys.district.all, 'list'] as const),
    /** Paged, server-searched — backs the scroll-lazy district dropdowns. */
    infinite: (stateId?: number, search?: string) =>
      [...queryKeys.district.all, 'infinite', stateId ?? 0, search ?? ''] as const,
    /** One district — for labelling a selection the loaded pages don't cover. */
    detail: (id: number) => [...queryKeys.district.all, 'detail', id] as const,
  },
  leaveType: {
    all: ['leave-type'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.leaveType.all, 'list', params] as const)
        : ([...queryKeys.leaveType.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.leaveType.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string) =>
      [...queryKeys.leaveType.all, 'infinite', search ?? ''] as const,
  },
  holiday: {
    all: ['holiday'] as const,
    list: (params?: PageParams, accountingYear?: string) =>
      params
        ? ([...queryKeys.holiday.all, 'list', params, accountingYear ?? ''] as const)
        : ([...queryKeys.holiday.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.holiday.all, 'detail', id] as const,
    /**
     * The dashboard's "add next year's holidays" banner. Under `holiday.all` so
     * any holiday write refreshes it — the banner clears itself once a company
     * has a holiday in the year.
     */
    reminder: (companyIds?: number[]) =>
      [...queryKeys.holiday.all, 'reminder', companyIds ?? []] as const,
  },
  allowanceDeduction: {
    all: ['allowance-deduction'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.allowanceDeduction.all, 'list', params] as const)
        : ([...queryKeys.allowanceDeduction.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.allowanceDeduction.all, 'detail', id] as const,
  },
  documentType: {
    all: ['document-type'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.documentType.all, 'list', params] as const)
        : ([...queryKeys.documentType.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.documentType.all, 'detail', id] as const,
    /** Paged, server-searched — backs the scroll-lazy dropdown (`use-*-select`). */
    infinite: (search?: string) =>
      [...queryKeys.documentType.all, 'infinite', search ?? ''] as const,
  },
  document: {
    all: ['document'] as const,
    /**
     * `documentTypeId` narrows the page to one category server-side, so it's
     * part of the key — a filtered page is a different result set, not a slice
     * of the unfiltered one.
     */
    list: (params?: PageParams, documentTypeId?: number) =>
      params
        ? ([...queryKeys.document.all, 'list', params, documentTypeId ?? 0] as const)
        : ([...queryKeys.document.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.document.all, 'detail', id] as const,
  },
  asset: {
    all: ['asset'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.asset.all, 'list', params] as const)
        : ([...queryKeys.asset.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.asset.all, 'detail', id] as const,
    /**
     * The asset's whole stock ledger — its own lines and its variants'. Keyed
     * apart from `assetVariant.movements`: asset 7 and variant 7 are unrelated
     * rows, so a stock level is cached by level AND id, never by id alone.
     */
    movements: (id: number, params?: PageParams) =>
      params
        ? ([...queryKeys.asset.all, 'movements', id, params] as const)
        : ([...queryKeys.asset.all, 'movements', id] as const),
  },
  /**
   * Asset variants and their stock ledger. A variant is addressed through its
   * asset, so the asset id is part of every key here — never cache a variant by
   * its own id alone.
   */
  assetVariant: {
    all: ['asset-variant'] as const,
    /** Everything under one asset — what a variant/stock mutation invalidates. */
    ofAsset: (assetId: number) => [...queryKeys.assetVariant.all, assetId] as const,
    list: (assetId: number, params?: PageParams) =>
      params
        ? ([...queryKeys.assetVariant.ofAsset(assetId), 'list', params] as const)
        : ([...queryKeys.assetVariant.ofAsset(assetId), 'list'] as const),
    detail: (assetId: number, id: number) =>
      [...queryKeys.assetVariant.ofAsset(assetId), 'detail', id] as const,
    /** The stock ledger of one variant. */
    movements: (assetId: number, id: number, params?: PageParams) =>
      params
        ? ([...queryKeys.assetVariant.ofAsset(assetId), 'movements', id, params] as const)
        : ([...queryKeys.assetVariant.ofAsset(assetId), 'movements', id] as const),
  },
  /**
   * Employee Permissions — the employee-app catalog (one per account, changes
   * only with the plan), the designations held in a department, and the
   * employee picker with each person's current set.
   */
  employeePermission: {
    all: ['employee-permission'] as const,
    catalog: () => [...queryKeys.employeePermission.all, 'catalog'] as const,
    designations: (companyId: number, departmentId: number | null) =>
      [...queryKeys.employeePermission.all, 'designations', companyId, departmentId ?? 0] as const,
    employeesAll: () => [...queryKeys.employeePermission.all, 'employees'] as const,
    employees: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.employeePermission.all, 'employees', filters, params] as const,
    /** Every employee matching the filters — the "Select all matching" read. */
    employeesMatching: (filters: QueryParams) =>
      [...queryKeys.employeePermission.all, 'employees', 'matching', filters] as const,
  },
  /**
   * The employee and its nine steps. Every step is its own sub-resource keyed by
   * the employee id, so `all` is what a mutation invalidates when a save could
   * have moved the completion flags — which is every save, since
   * `completed_steps` rides on the employee record itself.
   */
  employee: {
    all: ['employee'] as const,
    list: (params?: PageParams, status = 'all') =>
      params
        ? ([...queryKeys.employee.all, 'list', params, status] as const)
        : ([...queryKeys.employee.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.employee.all, 'detail', id] as const,
    /** Paged, server-searched, name-sorted — backs the detail header's scroll-lazy switcher. */
    infinite: (search?: string) =>
      [...queryKeys.employee.all, 'infinite', search ?? ''] as const,
    /**
     * The picker list — every company of the account, so no tenant on the key.
     * `search` is matched server-side, which makes each term its own result set.
     */
    picker: (search?: string) =>
      [...queryKeys.employee.all, 'picker', search ?? ''] as const,
    /** Step 2 — the KYC columns of one employee. */
    kyc: (id: number) => [...queryKeys.employee.all, 'kyc', id] as const,
    /** Step 3 — the wage structure inherited from the current designation. */
    wageStructure: (id: number) =>
      [...queryKeys.employee.all, 'wage-structure', id] as const,
    /**
     * Step 3 — the employee's own wage: both candidates (their override and the
     * designation's template), which one is in force, and the override's history.
     */
    wage: (id: number) => [...queryKeys.employee.all, 'wage', id] as const,
    /** Step 4 — every family member. */
    family: (id: number) => [...queryKeys.employee.all, 'family', id] as const,
    /** Step 5a — every qualification. */
    educations: (id: number) => [...queryKeys.employee.all, 'educations', id] as const,
    /** Step 5b — every prior employment. */
    experiences: (id: number) => [...queryKeys.employee.all, 'experiences', id] as const,
    /** Step 6 — every attachment. */
    documents: (id: number) => [...queryKeys.employee.all, 'documents', id] as const,
    /** Step 7 — every asset handout. */
    assets: (id: number) => [...queryKeys.employee.all, 'assets', id] as const,
    /** Step 8 — the posting history, newest first. */
    transfers: (id: number) => [...queryKeys.employee.all, 'transfers', id] as const,
    /** Step 8 — one posting expanded: service detail + its wage structure. */
    transfer: (id: number, serviceId: number) =>
      [...queryKeys.employee.all, 'transfer', id, serviceId] as const,
    /**
     * Step 9 — the shift resolved for ONE date, with the link of the precedence
     * chain that answered. The date is in the key: a different day is a different
     * answer, not a refetch of this one.
     */
    shiftOnDay: (id: number, date: string) =>
      [...queryKeys.employee.all, 'shift-on-day', id, date] as const,
    /** Step 9 — the assignment timeline, newest first. Unpaginated. */
    shiftTimeline: (id: number) =>
      [...queryKeys.employee.all, 'shift-timeline', id] as const,
    /** Step 8 — whether a de-active employee may rejoin, and into which companies. */
    rejoin: (id: number) => [...queryKeys.employee.all, 'rejoin', id] as const,
    /** Step 9 — the per-date roster overrides inside one window. */
    roster: (id: number, from: string, to: string, params?: PageParams) =>
      params
        ? ([...queryKeys.employee.all, 'roster', id, from, to, params] as const)
        : ([...queryKeys.employee.all, 'roster', id, from, to] as const),
  },
  /**
   * Leave Management — the company-wide leave register. `employeeId` scopes the
   * list to one person (`0` is the whole company), and the filters travel in the
   * key alongside the page since each combination is its own result set.
   */
  leave: {
    all: ['leave'] as const,
    list: (
      employeeId?: number,
      params?: PageParams,
      filters?: Record<string, unknown>,
    ) =>
      params
        ? ([
            ...queryKeys.leave.all,
            'list',
            employeeId ?? 0,
            params,
            filters ?? {},
          ] as const)
        : ([...queryKeys.leave.all, 'list', employeeId ?? 0] as const),
    detail: (id: number) => [...queryKeys.leave.all, 'detail', id] as const,
    /**
     * One employee's paid-allowance ledger for a calendar year. The year is in
     * the key because it IS the answer's scope — the allowances reset with it.
     */
    balance: (employeeId: number, year: number) =>
      [...queryKeys.leave.all, 'balance', employeeId, year] as const,
  },
  /**
   * The paid-allowance grids the balance above is computed from — two tiers,
   * two keys. The employee grant is scoped to a year; the designation policy is
   * standing and has none.
   */
  leaveQuota: {
    all: ['leave-quota'] as const,
    employee: (employeeId: number, year: number) =>
      [...queryKeys.leaveQuota.all, 'employee', employeeId, year] as const,
    designation: (designationId: number) =>
      [...queryKeys.leaveQuota.all, 'designation', designationId] as const,
  },
  /**
   * The account's leave approval chain. ACCOUNT-scoped, so no company in the key:
   * one chain answers for every company, which is the whole point of it.
   */
  leaveApprovalChain: {
    all: ['leave-approval-chain'] as const,
    detail: () => [...queryKeys.leaveApprovalChain.all, 'detail'] as const,
    /** The distinct role names the picker offers. */
    roles: () => [...queryKeys.leaveApprovalChain.all, 'roles'] as const,
  },
  /**
   * Payroll — the salary register, read one designation-month at a time.
   *
   * Everything that picks the register out is in the key: the company, the
   * period, the designation the columns are built for, the pending/complete side
   * and the page. Each combination is a different register rather than a refetch
   * of this one, so switching any of them must not show the previous answer's
   * rows under the new heading.
   */
  salary: {
    all: ['salary'] as const,
    register: (filters: Record<string, unknown>, params?: PageParams) =>
      params
        ? ([...queryKeys.salary.all, 'register', filters, params] as const)
        : ([...queryKeys.salary.all, 'register', filters] as const),
    /**
     * The processed month as the View Salary screen reads it — the same family
     * as the register, so a discard invalidating `salary.all` refreshes both.
     * The company, period, department and search term all pick a different
     * report out, so they're all in the key alongside the page.
     */
    report: (filters: Record<string, unknown>, params?: PageParams) =>
      params
        ? ([...queryKeys.salary.all, 'report', filters, params] as const)
        : ([...queryKeys.salary.all, 'report', filters] as const),
    /**
     * Pay Salary's two tabs. Same family again, deliberately: paying a salary
     * stamps `is_paid` on the very rows the register and the report show, so one
     * `salary.all` invalidation refreshes every screen that read them. The tab
     * (`unpaid`/`paid`) is part of `filters` — they're different reads, not two
     * views of one answer, so neither may show under the other's heading.
     */
    payments: (filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.salary.all, 'payments', filters, params] as const,
    /** The period's batches, newest first. */
    paymentHistory: (filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.salary.all, 'payment-history', filters, params] as const,
    /** One batch expanded, keyed by its id and the page of employees shown. */
    paymentBatch: (id: number, params: PageParams) =>
      [...queryKeys.salary.all, 'payment-batch', id, params] as const,
  },
  /**
   * Bonus Estimation — the estimate over a range, and what has been committed
   * for it.
   *
   * Its own root rather than a branch of `salary.all`: a bonus is written against
   * salary rows but never changes them, so a discard or a payment must not drag
   * this family with it, and saving a bonus must not invalidate the register.
   *
   * The two reads are separate families even though they share filters — the
   * estimate is what a bonus *would* cost and `saved` is what it *did*, so
   * neither may be shown under the other's heading while it loads. The
   * calculation base is deliberately NOT in the estimate key: all four bases come
   * back on every line, so switching the dropdown re-fills the column from the
   * answer already cached instead of firing a fresh read.
   */
  bonusEstimation: {
    all: ['bonus-estimation'] as const,
    estimate: (filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.bonusEstimation.all, 'estimate', filters, params] as const,
    saved: (filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.bonusEstimation.all, 'saved', filters, params] as const,
  },
  /**
   * Reports — the twelve statements, one family per module.
   *
   * The TYPE is part of the key, not a detail of the filters: Pay Slip and Pay
   * Register are different reads of the same month with different columns, and
   * neither may be shown under the other's heading while it loads.
   *
   * The filters (period or range, department, the employees it was narrowed to)
   * and the page — including its `sort`, which each type accepts only its own
   * columns for — pick a report out just as completely, so they're all in the key
   * alongside it.
   *
   * Deliberately its own root rather than under `salary.all`: reports only read.
   * Discarding a salary must still refresh them, which is what the `salary`
   * invalidation in `use-salary-mutations` doesn't reach — so those mutations
   * invalidate `reports.all` too.
   */
  reports: {
    all: ['reports'] as const,
    salary: (type: string, filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.reports.all, 'salary', type, filters, params] as const,
    pf: (type: string, filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.reports.all, 'pf', type, filters, params] as const,
    esic: (type: string, filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.reports.all, 'esic', type, filters, params] as const,
    pt: (type: string, filters: Record<string, unknown>, params: PageParams) =>
      [...queryKeys.reports.all, 'pt', type, filters, params] as const,
  },
  /**
   * Attendance Management — one company day at a time.
   *
   * The date is what picks a read out, so it sits in every key: yesterday's
   * cards must never be shown under today's heading while the new day loads.
   * `groups` is the card screen (company tiles + one page of cards, narrowed by
   * the group-name search); `groupEmployees` is one card opened, keyed by the
   * level it belongs to as well as the id — a department 4 and a designation 4
   * are different groups.
   */
  attendance: {
    all: ['attendance'] as const,
    groups: (date: string, params: PageParams) =>
      [...queryKeys.attendance.all, 'groups', date, params] as const,
    groupEmployees: (
      groupBy: string,
      groupId: number,
      date: string,
      status: string,
      params: PageParams,
    ) =>
      [
        ...queryKeys.attendance.all,
        'group-employees',
        groupBy,
        groupId,
        date,
        status,
        params,
      ] as const,
    /** One employee's month grid, keyed by the month it answers for. */
    employeeMonth: (employeeId: number, month: string) =>
      [...queryKeys.attendance.all, 'employee-month', employeeId, month] as const,
  },
  /**
   * The signed-in user's notifications — `features/notifications`. User-scoped,
   * not tenant-scoped. `list(params, filters)` is one page of the inbox (the
   * bell reads its own small first page through the same key shape);
   * `unreadCount` is the badge, kept separate so the socket can bump it without
   * touching a page.
   */
  notifications: {
    all: ['notifications'] as const,
    lists: () => [...queryKeys.notifications.all, 'list'] as const,
    list: (params: PageParams, filters: QueryParams) =>
      [...queryKeys.notifications.all, 'list', params, filters] as const,
    unreadCount: () => [...queryKeys.notifications.all, 'unread-count'] as const,
    preferences: () => [...queryKeys.notifications.all, 'preferences'] as const,
    devices: () => [...queryKeys.notifications.all, 'devices'] as const,
  },
  /**
   * Help & Support — the tickets this organization raised with the platform
   * desk (`features/support/ticket`).
   *
   * Account-scoped, so no company rides in the key. The screen's filters
   * (status, desk, severity, raiser) each pick a different result set out
   * server-side, so they travel alongside the page params rather than being
   * applied to a cached list.
   */
  supportTicket: {
    all: ['support-ticket'] as const,
    list: (params?: PageParams, filters?: Record<string, unknown>) =>
      params
        ? ([...queryKeys.supportTicket.all, 'list', params, filters ?? {}] as const)
        : ([...queryKeys.supportTicket.all, 'list'] as const),
    detail: (id: number) => [...queryKeys.supportTicket.all, 'detail', id] as const,
  },
  /**
   * Each desk's sub-categories, for the Raise Ticket dropdown. A platform-wide
   * master, so neither the account nor a company rides in the key — only the
   * desk, since each one has its own list.
   */
  supportSubCategory: {
    all: ['support-sub-category'] as const,
    list: (ticketType?: string, params?: PageParams) =>
      params
        ? ([...queryKeys.supportSubCategory.all, 'list', ticketType ?? '', params] as const)
        : ([...queryKeys.supportSubCategory.all, 'list', ticketType ?? ''] as const),
  },
  /**
   * The employee help desk — what this account's employees raised
   * (`features/support/employee-ticket`).
   *
   * `summary` is the tab strip's counts and sits under the same `all` prefix as
   * the list on purpose: every transition moves a ticket between two of those
   * counts, so one invalidation has to refresh both. It carries the list's
   * filters MINUS the status ones, which is exactly what the endpoint takes.
   *
   * `detail` holds the ticket AND its whole thread — the API answers them in one
   * call — so posting a reply invalidates that one key rather than a second one.
   */
  employeeSupportTicket: {
    all: ['employee-support-ticket'] as const,
    list: (params?: PageParams, filters?: Record<string, unknown>) =>
      params
        ? ([
            ...queryKeys.employeeSupportTicket.all,
            'list',
            params,
            filters ?? {},
          ] as const)
        : ([...queryKeys.employeeSupportTicket.all, 'list'] as const),
    summary: (filters?: Record<string, unknown>) =>
      [...queryKeys.employeeSupportTicket.all, 'summary', filters ?? {}] as const,
    detail: (id: number) =>
      [...queryKeys.employeeSupportTicket.all, 'detail', id] as const,
    /** The work-session breakdown behind one ticket's hands-on effort. */
    workSessions: (id: number) =>
      [...queryKeys.employeeSupportTicket.all, 'work-sessions', id] as const,
  },
  bank: {
    all: ['bank'] as const,
    list: (params?: PageParams) =>
      params
        ? ([...queryKeys.bank.all, 'list', params] as const)
        : ([...queryKeys.bank.all, 'list'] as const),
    /** Paged, server-searched — backs the scroll-lazy bank dropdown. */
    infinite: (search?: string) =>
      [...queryKeys.bank.all, 'infinite', search ?? ''] as const,
    /** One bank — for labelling a selection the loaded pages don't cover. */
    detail: (id: number) => [...queryKeys.bank.all, 'detail', id] as const,
  },
  /**
   * The tenant dashboard — `features/dashboard`. Every panel is a read of
   * `/user/dashboard/*` under ONE shared population filter, so each key carries
   * the whole serialised query: change a filter and all six panels re-fetch
   * together, which is the only way the tiles and the charts under them keep
   * describing the same population.
   *
   * `all` is the prefix a company switch invalidates; nothing here is mutated,
   * so no other invalidation exists.
   */
  /**
   * Contract expiry — `features/hr/contract-expiry`. One key per read of
   * `GET /user/employee-contracts/expiring`, carrying the whole query (filters,
   * paging) so each combination caches separately; `all` is the prefix a renew
   * or a complete invalidates, which is every panel and page showing the list.
   */
  contractExpiry: {
    all: ['contract-expiry'] as const,
    list: (query: QueryParams) => [...queryKeys.contractExpiry.all, 'list', query] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    summary: (query: QueryParams) => [...queryKeys.dashboard.all, 'summary', query] as const,
    series: (query: QueryParams) => [...queryKeys.dashboard.all, 'series', query] as const,
    breakdown: (query: QueryParams) =>
      [...queryKeys.dashboard.all, 'breakdown', query] as const,
    radar: (query: QueryParams) => [...queryKeys.dashboard.all, 'radar', query] as const,
    heatmap: (query: QueryParams) => [...queryKeys.dashboard.all, 'heatmap', query] as const,
    attention: (query: QueryParams) =>
      [...queryKeys.dashboard.all, 'attention', query] as const,
    /**
     * The same worklist read as an appending scroll ("All"). A separate key from
     * `attention`: the cached value is a list of batches rather than one page,
     * and the query carries no `limit`/`offset` — the batches do.
     */
    attentionInfinite: (query: QueryParams) =>
      [...queryKeys.dashboard.all, 'attention', 'infinite', query] as const,
  },
  /**
   * Office Task — `features/office-task/*`. Every module reads one shared mock
   * store (a template's assignment feeds My Tasks, which feeds Task Approval),
   * so a write in any of them invalidates `all`. `filters` and the page ride in
   * each list key: a different filter is a different result set.
   */
  officeTask: {
    all: ['office-task'] as const,
    /** The shared employee picker, per target (+ group for `already_assigned`). */
    employees: (filters: QueryParams, search?: string) =>
      [...queryKeys.officeTask.all, 'employees', filters, search ?? ''] as const,
    /** The delegate picker of an "other" project task — the active company's people. */
    delegates: (search?: string) =>
      [...queryKeys.officeTask.all, 'delegates', search ?? ''] as const,
    sopGroups: (params: PageParams) =>
      [...queryKeys.officeTask.all, 'sop-group', 'list', params] as const,
    sopGroupOptions: () => [...queryKeys.officeTask.all, 'sop-group', 'options'] as const,
    sopGroup: (id: number) =>
      [...queryKeys.officeTask.all, 'sop-group', 'detail', id] as const,
    sopGroupAssignees: (id: number) =>
      [...queryKeys.officeTask.all, 'sop-group', 'assignees', id] as const,
    sopAssignments: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'sop-assignment', 'list', filters, params] as const,
    sopAssignment: (id: number) =>
      [...queryKeys.officeTask.all, 'sop-assignment', 'detail', id] as const,
    sopAssignmentItems: (id: number) =>
      [...queryKeys.officeTask.all, 'sop-assignment', 'items', id] as const,
    sopAssignmentRuns: (id: number, range: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'sop-assignment', 'runs', id, range, params] as const,
    projectTasks: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'project-task', 'list', filters, params] as const,
    projectTask: (id: number) =>
      [...queryKeys.officeTask.all, 'project-task', 'detail', id] as const,
    projectWorks: (id: number, params: PageParams) =>
      [...queryKeys.officeTask.all, 'project-task', 'works', id, params] as const,
    projectWork: (id: number, workId: number) =>
      [...queryKeys.officeTask.all, 'project-task', 'work', id, workId] as const,
    projectWorkActivity: (id: number, workId: number) =>
      [...queryKeys.officeTask.all, 'project-task', 'activity', id, workId] as const,
    mySopTasks: (date: string, search: string) =>
      [...queryKeys.officeTask.all, 'my-task', 'sop', date, search] as const,
    myProjectTasks: (date: string, search: string) =>
      [...queryKeys.officeTask.all, 'my-task', 'project', date, search] as const,
    /** The active company's submission modes (START_STOP | DIRECT) for the board. */
    myTaskSettings: () => [...queryKeys.officeTask.all, 'my-task', 'settings'] as const,
    sopApprovals: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'approval', 'sop', filters, params] as const,
    projectApprovals: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'approval', 'project', filters, params] as const,
    sopAnalysis: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'sop', filters, params] as const,
    projectAnalysis: (filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'project', filters, params] as const,
    sopAnalysisEmployee: (employeeId: number, range: QueryParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'sop', 'employee', employeeId, range] as const,
    sopAnalysisRuns: (employeeId: number, filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'sop', 'employee', employeeId, 'runs', filters, params] as const,
    sopAnalysisChecklists: (employeeId: number, range: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'sop', 'employee', employeeId, 'checklists', range, params] as const,
    projectAnalysisEmployee: (employeeId: number, range: QueryParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'project', 'employee', employeeId, range] as const,
    projectAnalysisTasks: (employeeId: number, filters: QueryParams, params: PageParams) =>
      [...queryKeys.officeTask.all, 'analysis', 'project', 'employee', employeeId, 'tasks', filters, params] as const,
  },
} as const
