import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import { isForbiddenError } from '@/lib/api-error'
import { fetchAttendanceImageRetention } from './attendance-image-retention-api'

/** GET /user/attendance-image-retention — the whole Image Retention tab. */
export function useAttendanceImageRetention() {
  return useQuery({
    queryKey: queryKeys.attendanceImageRetention.all,
    queryFn: fetchAttendanceImageRetention,
    // `keep_from_date` moves with the calendar — re-read whenever the tab opens.
    refetchOnMount: 'always',
    // A 403 is the server's final answer — retrying only delays the screen.
    retry: (failureCount, error) => !isForbiddenError(error) && failureCount < 1,
  })
}
