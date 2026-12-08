import type { UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogForm,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatRetentionPeriod } from '../lib/image-retention'
import type { RetentionFormValues } from '../schemas'
import type { CompanyImageRetention } from '../types'
import { RetentionPeriodFields } from './retention-period-fields'

/** "Set custom" / "Edit" — one company's own retention period. */
export function CompanyRetentionDialog({
  company,
  form,
  onClose,
  onSubmit,
  saving,
}: {
  company: CompanyImageRetention | null
  form: UseFormReturn<RetentionFormValues>
  onClose: () => void
  onSubmit: () => void
  saving: boolean
}) {
  const error = form.formState.errors.amount?.message

  return (
    <Dialog open={company !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent onClose={onClose} className="max-w-md">
        <DialogForm
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {company?.override ? 'Edit Custom Retention' : 'Set Custom Retention'}
            </DialogTitle>
            <DialogDescription>
              {company
                ? `${company.companyName} keeps its punch selfies for this long, instead of the account default. Currently ${formatRetentionPeriod(company.effective)}.`
                : null}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="py-5">
            <RetentionPeriodFields control={form.control} error={error} disabled={saving} />
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogForm>
      </DialogContent>
    </Dialog>
  )
}
