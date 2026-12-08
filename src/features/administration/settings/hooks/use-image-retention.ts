import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  ApiError,
  getApiErrorMessage,
  isForbiddenError,
  isNotFoundError,
} from '@/lib/api-error'
import { PERMISSIONS, useResourceAccess } from '@/features/permissions'
import { useAttendanceImageRetention } from '../api/use-attendance-image-retention'
import {
  useUpdateAccountImageRetention,
  useUpdateCompanyImageRetention,
} from '../api/use-attendance-image-retention-mutations'
import { retentionFormSchema, type RetentionFormValues, type RetentionPayload } from '../schemas'
import {
  formatRetentionPeriod,
  isRetentionFormChanged,
  isRetentionShortened,
  retentionFormToPayload,
  retentionFormToPeriod,
  retentionToFormValues,
} from '../lib/image-retention'
import type { CompanyImageRetention, RetentionPeriod } from '../types'

const BAD_REQUEST_STATUS = 400

const EMPTY_RETENTION_FORM: RetentionFormValues = {
  useDefault: true,
  amount: '',
  unit: 'MONTH',
}

/** A save waiting on the user's "yes". */
export interface RetentionConfirm {
  title: string
  description: string
  /** True when images will be deleted — paints the dialog red. */
  destructive: boolean
  confirmLabel: string
  /** Companies whose images go too (an account-default shortening). */
  affected: string[]
  run: () => void
}

/** "Images older than 1 month will be permanently deleted tonight…" */
function shorteningMessage(next: RetentionPeriod, scope: string) {
  return `Images older than ${formatRetentionPeriod(next)} ${scope}will be permanently deleted tonight at 2:30 AM. This cannot be undone. Continue?`
}

/** Shows a save's error where the API doc asks: 400 under the input, the rest as a toast. */
function reportSaveError(
  error: unknown,
  form: UseFormReturn<RetentionFormValues> | null,
  fallback: string,
) {
  const message = getApiErrorMessage(error, fallback)
  if (form && error instanceof ApiError && error.status === BAD_REQUEST_STATUS) {
    form.setError('amount', { message })
    return
  }
  toast.error(message)
}

/**
 * Administration → Settings → Image Retention. One read drives the tab: the
 * account default card (its own editor) and the companies table, whose rows
 * open a dialog to set a custom period or reset to the account default.
 *
 * Any save that SHORTENS the period in force asks first — images past the new
 * period are deleted that same night and can't be brought back.
 */
export function useImageRetention() {
  const retention = useAttendanceImageRetention()
  const saveAccount = useUpdateAccountImageRetention()
  const saveCompany = useUpdateCompanyImageRetention()
  const { canUpdate } = useResourceAccess(PERMISSIONS.settings)
  const data = retention.data

  /** Set once the server refuses the account save with a 403 — the editor stays shut. */
  const [accountLocked, setAccountLocked] = useState(false)
  const [confirm, setConfirm] = useState<RetentionConfirm | null>(null)

  /* ── Account default ──────────────────────────────────────────────────── */

  const accountForm = useForm<RetentionFormValues>({
    resolver: zodResolver(retentionFormSchema),
    defaultValues: EMPTY_RETENTION_FORM,
  })

  // Re-seed whenever the account level changes on the server (a save, another tab).
  const accountSeedKey = data
    ? JSON.stringify([data.accountDefault, data.accountEffective])
    : null
  const accountSeeded = useRef<string | null>(null)
  useEffect(() => {
    if (!data || accountSeedKey === accountSeeded.current) return
    accountSeeded.current = accountSeedKey
    accountForm.reset(retentionToFormValues(data.accountDefault, data.accountEffective))
  }, [data, accountSeedKey, accountForm])

  const accountValues = useWatch({ control: accountForm.control }) as RetentionFormValues
  const accountDirty = !!data && isRetentionFormChanged(accountValues, data.accountDefault)
  const canEditAccount =
    canUpdate && !!data?.canUpdateAccountDefault && !accountLocked

  const putAccount = (payload: RetentionPayload) =>
    saveAccount.mutate(payload, {
      onSuccess: () => {
        setConfirm(null)
        toast.success('Account default saved.')
      },
      onError: (error) => {
        setConfirm(null)
        if (isForbiddenError(error)) setAccountLocked(true)
        reportSaveError(error, accountForm, "Couldn't save the account default.")
      },
    })

  const submitAccount = accountForm.handleSubmit((values) => {
    if (!data) return
    const payload = retentionFormToPayload(values)
    // Cleared → the platform default is what will apply.
    const next = retentionFormToPeriod(values) ?? data.platformDefault
    if (!isRetentionShortened(data.accountEffective, next)) {
      putAccount(payload)
      return
    }
    setConfirm({
      title: 'Shorten Image Retention?',
      description: shorteningMessage(next, ''),
      destructive: true,
      confirmLabel: 'Delete and Save',
      // Every company without its own value follows the account down.
      affected: data.companies.filter((c) => c.source !== 'COMPANY').map((c) => c.companyName),
      run: () => putAccount(payload),
    })
  })

  /* ── Companies ────────────────────────────────────────────────────────── */

  /** The company whose custom-period dialog is open. */
  const [editing, setEditing] = useState<CompanyImageRetention | null>(null)

  const companyForm = useForm<RetentionFormValues>({
    resolver: zodResolver(retentionFormSchema),
    defaultValues: EMPTY_RETENTION_FORM,
  })

  const openCompany = (company: CompanyImageRetention) => {
    // The dialog sets a value of the company's own — never "use default".
    const shown = company.override ?? company.effective
    companyForm.reset({ useDefault: false, amount: String(shown.amount), unit: shown.unit })
    setEditing(company)
  }

  const putCompany = (
    company: CompanyImageRetention,
    payload: RetentionPayload,
    form: UseFormReturn<RetentionFormValues> | null,
  ) =>
    saveCompany.mutate(
      { companyId: company.companyId, payload },
      {
        onSuccess: () => {
          setConfirm(null)
          setEditing(null)
          toast.success(
            payload.retention_amount === null
              ? `${company.companyName} now follows the account default.`
              : `Retention saved for ${company.companyName}.`,
          )
        },
        onError: (error) => {
          setConfirm(null)
          if (isNotFoundError(error)) {
            toast.error('Company not found')
            setEditing(null)
            void retention.refetch()
            return
          }
          reportSaveError(error, form, "Couldn't save the company's retention.")
        },
      },
    )

  const submitCompany = companyForm.handleSubmit((values) => {
    const company = editing
    if (!company) return
    const payload = retentionFormToPayload(values)
    const next = retentionFormToPeriod(values) ?? company.effective
    if (!isRetentionShortened(company.effective, next)) {
      putCompany(company, payload, companyForm)
      return
    }
    setConfirm({
      title: 'Shorten Image Retention?',
      description: shorteningMessage(next, `for ${company.companyName} `),
      destructive: true,
      confirmLabel: 'Delete and Save',
      affected: [],
      run: () => putCompany(company, payload, companyForm),
    })
  })

  /** "Reset to account default" — always asks; in red when it shortens. */
  const resetCompany = (company: CompanyImageRetention) => {
    if (!data) return
    const payload: RetentionPayload = { retention_amount: null, retention_unit: null }
    const next = data.accountEffective
    const shortened = isRetentionShortened(company.effective, next)
    setConfirm({
      title: shortened ? 'Shorten Image Retention?' : 'Reset to Account Default?',
      description: shortened
        ? shorteningMessage(next, `for ${company.companyName} `)
        : `${company.companyName} will follow the account default (${formatRetentionPeriod(next)}).`,
      destructive: shortened,
      confirmLabel: shortened ? 'Delete and Reset' : 'Reset',
      affected: [],
      run: () => putCompany(company, payload, null),
    })
  }

  const isForbidden = isForbiddenError(retention.error)

  return {
    data,
    isLoading: retention.isLoading,
    isError: retention.isError && !isForbidden,
    error: retention.error,
    isForbidden,
    forbiddenMessage: isForbidden ? getApiErrorMessage(retention.error) : undefined,
    canUpdate,

    account: {
      form: accountForm,
      canEdit: canEditAccount,
      isDirty: accountDirty,
      isSaving: saveAccount.isPending,
      discard: () => {
        if (data) accountForm.reset(retentionToFormValues(data.accountDefault, data.accountEffective))
      },
      submit: submitAccount,
    },

    company: {
      editing,
      form: companyForm,
      open: openCompany,
      close: () => setEditing(null),
      submit: submitCompany,
      reset: resetCompany,
      isSaving: saveCompany.isPending,
    },

    confirm: {
      pending: confirm,
      cancel: () => setConfirm(null),
      run: () => confirm?.run(),
      isRunning: saveAccount.isPending || saveCompany.isPending,
    },
  }
}
