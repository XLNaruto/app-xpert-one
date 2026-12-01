import { Outlet } from '@tanstack/react-router'
import { asset } from '@/lib/asset'
import { BrandLogo } from '@/components/common/brand-logo'
import { CompanySelectGate, useCompanyScope } from '@/features/company'
import { useAppConfig } from '@/features/config'
import { usePermissions } from '@/features/permissions'
import { useIpAccessModeGlobal } from '@/features/administration/ip-address'
import { useNotificationCenter } from '@/features/notifications'
import { Sidebar } from './components/sidebar'
import { Topbar } from './components/topbar'

export function DashboardLayout() {
  // Load the media base URL once, globally, so `mediaUrl()` can resolve image
  // and document paths synchronously from anywhere inside the shell.
  useAppConfig()
  // Load the user's role + permission codes once, globally, so the sidebar's
  // gates and every `useCan()` / `<Can>` check answer from a warm cache.
  usePermissions()
  // Load the company's IP access mode once, globally, same as the role above: it
  // warms the IP screen's header, and a barred network (`RESTRICTED_IP`) is met
  // by the full-screen overlay on entering the app instead of only on that screen.
  useIpAccessModeGlobal()
  // Keep the bell live once, globally: the realtime socket, foreground pushes,
  // push clicks, and registering this browser for push after login.
  useNotificationCenter()
  /* Switching the active company invalidates every record id on screen: a
     detail / create / edit page falls back to its module's list, and the key
     below re-mounts whatever screen is showing so nothing it was holding —
     a picked designation, a branch filter, a half-filled form — survives into
     a tenant that doesn't own it. */
  const companyScopeKey = useCompanyScope()

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Blocks the shell until a multi-company user picks an active company */}
      <CompanySelectGate />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden p-6">
          <div className="min-w-0 flex-1">
            <Outlet key={companyScopeKey} />
          </div>
          <footer className="mt-6 border-t pt-4">
            <div className="flex w-full flex-col items-center justify-between gap-2 text-sm font-medium text-muted-foreground sm:flex-row">
              <p className="inline-flex items-center gap-1.5">
                <span className="text-[22px] leading-none">©</span>
                <span>{new Date().getFullYear()}</span>
                <BrandLogo className="h-5 w-[70px]" />
                <span>. All Rights Reserved.</span>
              </p>
              <a
                href="https://www.xpertlab.com"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 font-semibold transition-opacity hover:opacity-80"
              >
                <span className="text-foreground">Designed &amp; Developed By</span>
                <img
                  alt="XpertLab"
                  className="h-6 w-auto object-contain"
                  src={asset('media/logos/xpertlab-logo.webp')}
                />
              </a>
            </div>
          </footer>
        </main>
      </div>
    </div>
  )
}
