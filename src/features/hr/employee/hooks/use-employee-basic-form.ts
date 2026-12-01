import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { getApiErrorMessage, isConflictError } from '@/lib/api-error'
import { IMAGE_CONTENT_TYPES } from '@/lib/uploads'
import { checkFileContent } from '@/lib/file-signature'
import { useStateSelect } from '@/features/master/state'
import { useDistrictSelect } from '@/features/master/district'
import {
  employeeBasicEditSchema,
  employeeBasicSchema,
  type EmployeeBasicFormValues,
} from '../schemas'
import { EMPTY_EMPLOYEE_BASIC_FORM } from '../constants'
import {
  useCreateEmployee,
  useUpdateEmployee,
  useUploadEmployeePhoto,
} from '../api/use-employee-mutations'
import { employeeToBasicFormValues } from '../lib/employee-mappers'
import { usePostingOptions } from './use-posting-options'
import type { Employee } from '../types'

/**
 * Step 1 — the person, their address, contact, health and their posting.
 *
 * One form, but two endpoints behind it: `POST /user/employees` creates the person
 * *and* their opening posting together, and `PATCH` writes the person plus the
 * current posting. Which one runs is decided by whether an employee already
 * exists, and a successful create hands its new id back up so the wizard can move
 * on to step 2 — which is only addressable once that id exists.
 *
 * The step has one save, and it moves the wizard on. A save that doesn't validate
 * moves nothing — `handleSubmit` never reaches the mutation, and `notifyInvalid`
 * says which field held it back.
 */
export function useEmployeeBasicForm({
  employee,
  onCreated,
  onSaved,
}: {
  /** The record being edited, or `undefined` for a fresh employee. */
  employee: Employee | undefined
  /** A new employee was created — the wizard adopts the id and opens step 2. */
  onCreated: (id: number) => void
  /** An existing employee was saved — the wizard opens the next step. */
  onSaved: () => void
}) {
  const isEdit = employee !== undefined
  const employeeId = employee?.id ?? Number.NaN

  const createEmployee = useCreateEmployee()
  const updateEmployee = useUpdateEmployee(employeeId)
  const uploadPhoto = useUploadEmployeePhoto()

  const form = useForm<EmployeeBasicFormValues>({
    // Edit accepts any 10-digit mobile, so a number stored before the 6–9 rule
    // doesn't lock the record.
    resolver: zodResolver(isEdit ? employeeBasicEditSchema : employeeBasicSchema),
    defaultValues: EMPTY_EMPLOYEE_BASIC_FORM,
  })
  const { control, setValue, reset, handleSubmit } = form

  /**
   * The picked file, held until Save. Nothing is presigned or PUT while the user
   * is still filling the form: an abandoned form leaves no stray object in
   * storage, and swapping the photo three times costs one upload, not three. The
   * form's `photo` value stays the *stored* key until the save's upload lands.
   */
  const [photoFile, setPhotoFile] = useState<File | null>(null)

  // Seed the form once the record loads (edit mode only). A re-seed discards the
  // pending photo along with everything else typed — the two have to agree.
  useEffect(() => {
    if (employee) {
      reset(employeeToBasicFormValues(employee, EMPTY_EMPLOYEE_BASIC_FORM))
      setPhotoFile(null)
    }
  }, [employee, reset])

  /**
   * Only what the *layout* depends on is watched here — the permanent block is
   * hidden while this is on. The address mirror and the contract-date
   * derivations watch their own fields inside `<SameAsCurrentMirror />` and
   * `<ContractDatesSync />`, so typing in an address or a contract period
   * doesn't re-render the whole step.
   */
  const sameAsCurrent = useWatch({ control, name: 'sameAsCurrent' })
  /** The Talk email and password show only while Talk is on. */
  const isTalkEnabled = useWatch({ control, name: 'isTalkEnabled' })
  /** With a stored login the two fields are optional — blank keeps what's there. */
  const hasTalkLogin = useWatch({ control, name: 'storedTalkEmail' }) !== ''

  /* ── Dropdowns ─────────────────────────────────────────────────────────── */

  const currentStateId = useWatch({ control, name: 'currentStateId' })
  const currentDistrictId = useWatch({ control, name: 'currentDistrictId' })
  const permanentStateId = useWatch({ control, name: 'permanentStateId' })
  const permanentDistrictId = useWatch({ control, name: 'permanentDistrictId' })
  const branchId = useWatch({ control, name: 'branchId' })
  const designationId = useWatch({ control, name: 'designationId' })

  /**
   * Both geography dropdowns page in as they're scrolled and search server-side,
   * so the form never pulls all ~36 states or the district master's ~800 rows up
   * front. The employee response carries no state/district *names*, only ids, so
   * each selection is labelled by a background read of that one row.
   */
  const currentState = useStateSelect({
    selected: currentStateId ? { value: currentStateId } : undefined,
  })
  const currentDistrict = useDistrictSelect({
    stateId: currentStateId ? Number(currentStateId) : undefined,
    selected: currentDistrictId ? { value: currentDistrictId } : undefined,
  })
  const permanentState = useStateSelect({
    selected: permanentStateId ? { value: permanentStateId } : undefined,
  })
  const permanentDistrict = useDistrictSelect({
    stateId: permanentStateId ? Number(permanentStateId) : undefined,
    selected: permanentDistrictId ? { value: permanentDistrictId } : undefined,
  })

  // The employee response carries only the posting's ids, so a saved branch or
  // designation off the first page is labelled by a background read of that row.
  const postingOptions = usePostingOptions({ branchId, designationId })

  /** Pick a state and clear its district — it won't exist under the new state. */
  const changeCurrentState = (value: string, onChange: (value: string) => void) => {
    onChange(value)
    setValue('currentDistrictId', '')
  }
  const changePermanentState = (value: string, onChange: (value: string) => void) => {
    onChange(value)
    setValue('permanentDistrictId', '')
  }

  /* ── Photo ─────────────────────────────────────────────────────────────── */

  /**
   * Take (or clear) the pending file. The content type is checked here rather
   * than at save time — the file dialog is already filtered, but a user who gets
   * an unsupported one through should hear about it now, not lose a save to it.
   */
  const pickPhotoFile = async (file: File | null) => {
    if (file && !(IMAGE_CONTENT_TYPES as readonly string[]).includes(file.type)) {
      toast.error('Photo Must Be a JPG, PNG or WebP Image.')
      return
    }
    // `file.type` comes from the name, so an image-shaped extension on some
    // other file gets past the line above. The bytes decide.
    if (file) {
      const mismatch = await checkFileContent(file, IMAGE_CONTENT_TYPES)
      if (mismatch) {
        toast.error(mismatch)
        return
      }
    }
    setPhotoFile(file)
  }

  /* ── Submit ────────────────────────────────────────────────────────────── */

  /**
   * A primary mobile the employee app already signs in with — another
   * employee's, or an "other" given tasks by name in any company — is a 409
   * about that number, so it's shown under the field as well as in the toast.
   * Other 409s don't name the mobile and stay a toast only.
   */
  const showMobileConflict = (error: Error) => {
    if (isConflictError(error) && /mobile number/i.test(error.message)) {
      form.setError('mobileNumber1', { message: error.message }, { shouldFocus: true })
    }
  }

  /**
   * The Talk errors name their field only in the message — a taken email (409),
   * a missing email or password (400) — so they're matched on it and shown
   * under the field as well as in the toast.
   */
  const showTalkError = (error: Error) => {
    const message = error.message
    if (/talk email and password/i.test(message)) {
      form.setError('talkEmail', { message }, { shouldFocus: true })
      form.setError('talkPassword', { message })
    } else if (/talk password/i.test(message)) {
      form.setError('talkPassword', { message }, { shouldFocus: true })
    } else if (/talk email|already has a talk login/i.test(message)) {
      form.setError('talkEmail', { message }, { shouldFocus: true })
    }
  }

  const submit = handleSubmit(async (values) => {
    // The photo is uploaded as part of the save, not when it was picked. It has
    // to land first: the record stores the key the presigned PUT answers.
    let payload = values
    if (photoFile) {
      try {
        const key = await uploadPhoto.mutateAsync(photoFile)
        setValue('photo', key)
        setPhotoFile(null)
        payload = { ...values, photo: key }
      } catch (error) {
        // The pending file is kept, so Save can be pressed again without
        // re-picking — and nothing was written, so there's no half-saved record.
        toast.error(getApiErrorMessage(error, "Couldn't upload the photo."))
        return
      }
    }

    if (isEdit) {
      updateEmployee.mutate(payload, {
        onSuccess: () => {
          toast.success('Basic Detail Saved')
          onSaved()
        },
        onError: (error) => {
          showMobileConflict(error)
          showTalkError(error)
          toast.error(getApiErrorMessage(error, "Couldn't save."))
        },
      })
      return
    }

    createEmployee.mutate(payload, {
      onSuccess: (created) => {
        toast.success('Employee Created')
        // Every later step is addressed by this id, so the wizard has to adopt it
        // before any of them can open.
        onCreated(created.id)
      },
      onError: (error) => {
        showMobileConflict(error)
        showTalkError(error)
        toast.error(getApiErrorMessage(error, "Couldn't create the employee."))
      },
    })
  })

  return {
    form,
    register: form.register,
    control,
    errors: form.formState.errors,
    isEdit,
    isPending:
      createEmployee.isPending || updateEmployee.isPending || uploadPhoto.isPending,
    isUploadingPhoto: uploadPhoto.isPending,
    photoFile,
    pickPhotoFile,
    sameAsCurrent,
    isTalkEnabled,
    hasTalkLogin,
    currentState,
    currentDistrict,
    permanentState,
    permanentDistrict,
    changeCurrentState,
    changePermanentState,
    hasCurrentState: Boolean(currentStateId),
    hasPermanentState: Boolean(permanentStateId),
    postingOptions,
    onSubmit: submit,
  }
}
