import { Controller, useWatch, type Control } from 'react-hook-form'
import { Field } from '@/components/common/form-field'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { numericInputProps } from '@/lib/numeric-input'
import { RETENTION_UNIT_OPTIONS } from '../constants'
import { RETENTION_UNIT_MAX, type RetentionFormValues } from '../schemas'

/**
 * A retention period editor: a whole number plus Weeks / Months / Years. With
 * `defaultLabel` it also carries a "use the default" switch that, when on,
 * clears this level and greys the number out.
 */
export function RetentionPeriodFields({
  control,
  error,
  disabled,
  defaultLabel,
}: {
  control: Control<RetentionFormValues>
  error?: string
  disabled?: boolean
  /** e.g. "Use the Platform Default (2 months)". Omit to hide the switch. */
  defaultLabel?: string
}) {
  const [useDefault, unit] = useWatch({ control, name: ['useDefault', 'unit'] })
  const locked = disabled || (!!defaultLabel && useDefault)

  return (
    <div className="space-y-3">
      {defaultLabel && (
        <Controller
          control={control}
          name="useDefault"
          render={({ field }) => (
            <label className="flex w-fit cursor-pointer items-center gap-2.5 text-sm">
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
                disabled={disabled}
                aria-label={defaultLabel}
              />
              <span className={disabled ? 'text-muted-foreground' : undefined}>
                {defaultLabel}
              </span>
            </label>
          )}
        />
      )}

      <Field
        label="Keep Images For"
        required={!locked}
        hint={`Up to 520 Weeks, 120 Months or 10 Years.`}
        error={locked ? undefined : error}
      >
        <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,10rem)] gap-3">
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <Input
                {...numericInputProps({ decimals: 0 })}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                disabled={locked}
                aria-invalid={!locked && !!error}
                aria-label="Retention amount"
                placeholder={`1 – ${RETENTION_UNIT_MAX[unit]}`}
              />
            )}
          />
          <Controller
            control={control}
            name="unit"
            render={({ field }) => (
              <Combobox
                options={RETENTION_UNIT_OPTIONS}
                value={field.value}
                onChange={(v) => v && field.onChange(v)}
                searchable={false}
                disabled={locked}
              />
            )}
          />
        </div>
      </Field>
    </div>
  )
}
