import { Building2, CircleCheck, CircleDashed, Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import { StatCard } from '@/components/common/stat-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import type { FenceCompany, FenceSummary } from '../types'

interface GeoFenceOverviewHeaderProps {
  company: FenceCompany | null
  summary: FenceSummary | null
  isLoading: boolean
  canCreate: boolean
  canUpdate: boolean
  onDrawCompany: () => void
  onClearCompany: () => void
}

/** Company-fence card + the three summary counts. */
export function GeoFenceOverviewHeader({
  company,
  summary,
  isLoading,
  canCreate,
  canUpdate,
  onDrawCompany,
  onClearCompany,
}: GeoFenceOverviewHeaderProps) {
  if (isLoading && !summary) {
    return (
      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardContent className="flex h-full flex-col gap-3 p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-muted-foreground">Company Fence</p>
              <p className="mt-1 truncate font-heading text-base font-semibold" title={company?.name}>
                {company?.name ?? '—'}
              </p>
            </div>
            <span className="rounded-lg bg-primary/10 p-2 text-primary">
              <Building2 className="size-4" />
            </span>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-2">
            <Badge variant={company?.hasFence ? 'success' : 'secondary'}>
              {company?.hasFence ? `Set (${company.fence?.length ?? 0} Points)` : 'Not Set'}
            </Badge>
            {company && !company.hasFence && canCreate && (
              <Button size="sm" variant="outline" className="h-7 px-2" onClick={onDrawCompany}>
                <Plus /> Draw
              </Button>
            )}
            {company?.hasFence && canUpdate && (
              <>
                <Button size="sm" variant="outline" className="h-7 px-2" onClick={onDrawCompany}>
                  <Pencil /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-destructive hover:text-destructive"
                  onClick={onClearCompany}
                >
                  <Trash2 /> Clear
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
      <StatCard label="Total Departments" value={summary?.total ?? 0} icon={Layers} />
      <StatCard label="Fenced" value={summary?.withFence ?? 0} icon={CircleCheck} />
      <StatCard label="Not Fenced" value={summary?.withoutFence ?? 0} icon={CircleDashed} />
    </div>
  )
}
