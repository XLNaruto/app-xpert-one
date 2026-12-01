import { createFileRoute } from '@tanstack/react-router'
import { GeoFenceListPage } from '@/features/administration/geo-fence'

export const Route = createFileRoute('/_authenticated/administration/geo-fence/')({
  component: GeoFenceListPage,
})
