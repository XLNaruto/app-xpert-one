import { AlertCircle, BellRing, Lock, MonitorSmartphone, PauseCircle, PlayCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { getApiErrorMessage } from '@/lib/api-error'
import { cn, formatDateTime } from '@/lib/utils'
import { DELIVERY_MODE_OPTIONS, PAUSE_OPTIONS } from '../constants'
import { browserLabel } from '../lib/notification-mappers'
import { useNotificationPreferencesForm } from '../hooks/use-notification-preferences-form'

/** The Settings tab — delivery mode, pause, this browser, and per-type switches. */
export function NotificationPreferencesPanel() {
  const form = useNotificationPreferencesForm()

  if (form.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (form.isError || !form.prefs) {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
        <AlertCircle className="mt-0.5 size-4 shrink-0" />
        <span>{getApiErrorMessage(form.error, "Couldn't Load Your Notification Settings.")}</span>
      </p>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Delivery</CardTitle>
          <CardDescription>
            How Notifications Reach You. Changes Apply to New Notifications Only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div role="radiogroup" aria-label="Delivery mode" className="grid gap-3 md:grid-cols-3">
            {DELIVERY_MODE_OPTIONS.map((option) => {
              const selected = form.deliveryMode === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => form.setDeliveryMode(option.value)}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-accent/50',
                    selected && 'border-primary bg-primary/5 ring-1 ring-primary',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                      selected ? 'border-primary' : 'border-muted-foreground/50',
                    )}
                  >
                    {selected && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3">
            {form.paused ? (
              <>
                <PauseCircle className="size-5 text-warning" />
                <p className="flex-1 text-sm">
                  Paused Until{' '}
                  <span className="font-semibold">{formatDateTime(form.pausedUntil)}</span>
                  <span className="block text-xs text-muted-foreground">
                    Nothing Is Delivered Meanwhile — Mandatory Alerts Still Reach the Bell.
                  </span>
                </p>
                <Button size="sm" onClick={form.resume} disabled={form.isSaving}>
                  <PlayCircle className="size-4" />
                  Resume
                </Button>
              </>
            ) : (
              <>
                <PauseCircle className="size-5 text-muted-foreground" />
                <p className="flex-1 text-sm">
                  Pause All Notifications
                  <span className="block text-xs text-muted-foreground">
                    Take a Break — Everything Resumes on Its Own.
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {PAUSE_OPTIONS.map((option) => (
                    <Button
                      key={option.hours}
                      size="sm"
                      variant="outline"
                      onClick={() => form.pause(option.hours)}
                      disabled={form.isSaving}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MonitorSmartphone className="size-4" />
            Browser Notifications
          </CardTitle>
          <CardDescription>
            Pushes Arrive on Browsers Where You've Allowed Notifications, Even When the Panel Is
            Closed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {!form.pushConfigured ? (
            <p className="text-sm text-muted-foreground">
              Browser Notifications Aren't Set Up for This Environment.
            </p>
          ) : form.browserPermission === 'unsupported' ? (
            <p className="text-sm text-muted-foreground">
              This Browser Doesn't Support Notifications.
            </p>
          ) : form.browserPermission === 'denied' ? (
            <p className="text-sm text-muted-foreground">
              Notifications Are Blocked for This Site. Allow Them in Your Browser's Site Settings,
              Then Reload the Page.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex-1 text-sm text-muted-foreground">
                {form.browserPermission === 'granted'
                  ? 'Allowed in This Browser.'
                  : 'Not Yet Allowed in This Browser.'}
              </p>
              <Button
                size="sm"
                variant={form.browserPermission === 'granted' ? 'outline' : 'default'}
                onClick={form.enableBrowserPush}
                disabled={form.isEnablingPush}
              >
                <BellRing className="size-4" />
                {form.browserPermission === 'granted' ? 'Re-register This Browser' : 'Allow Notifications'}
              </Button>
            </div>
          )}

          {form.devices.length > 0 && (
            <div className="rounded-lg border">
              <p className="border-b px-3 py-2 text-xs font-medium uppercase text-muted-foreground">
                Registered Browsers
              </p>
              <ul className="divide-y">
                {form.devices.map((device) => (
                  <li key={device.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                    <span className="truncate" title={device.userAgent}>
                      {browserLabel(device.userAgent)}
                    </span>
                    {(device.updatedAt ?? device.createdAt) && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatDateTime(device.updatedAt ?? device.createdAt)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {form.prefs.categories.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            There Are No Notification Types Available for Your Role.
          </CardContent>
        </Card>
      ) : (
        form.prefs.categories.map((category) => (
          <Card key={category.key}>
            <CardHeader>
              <CardTitle>{category.label}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="hidden grid-cols-[1fr_6rem_6rem] gap-4 border-y bg-muted/40 px-6 py-2 text-xs font-medium uppercase text-muted-foreground sm:grid">
                <span>Notification</span>
                <span className="text-center">In Panel</span>
                <span className="text-center">Push</span>
              </div>
              <ul className="divide-y">
                {category.types.map((t) => (
                  <li
                    key={t.type}
                    className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-6 py-3 sm:grid-cols-[1fr_6rem_6rem]"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {t.label}
                        {t.mandatory && (
                          <Badge variant="warning" className="gap-1">
                            <Lock className="size-3" />
                            Mandatory
                          </Badge>
                        )}
                      </p>
                      {t.description && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                      )}
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[10px] uppercase text-muted-foreground sm:hidden">Panel</span>
                      <Switch
                        checked={t.mandatory || t.inApp}
                        disabled={t.mandatory}
                        onCheckedChange={(v) => form.setInApp(t, v)}
                        aria-label={`${t.label} in panel`}
                      />
                    </div>
                    <div
                      className="flex flex-col items-center gap-1"
                      title={
                        form.pushInactive
                          ? 'Push Only Applies When Delivery Is System + Panel.'
                          : !t.inApp && !t.mandatory
                            ? 'Turned Off in the Panel, So Never Received.'
                            : undefined
                      }
                    >
                      <span className="text-[10px] uppercase text-muted-foreground sm:hidden">Push</span>
                      <Switch
                        checked={t.push}
                        // Grey out where push has no effect: delivery isn't
                        // System + Panel, or the type is off entirely.
                        disabled={form.pushInactive || (!t.inApp && !t.mandatory)}
                        onCheckedChange={(v) => form.setPush(t, v)}
                        aria-label={`${t.label} push`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
