import { useMutation, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '@/lib/query-keys'
import type { RetentionPayload } from '../schemas'
import { replaceCompanyRetention } from '../lib/image-retention'
import type { AttendanceImageRetention } from '../types'
import {
  updateAccountImageRetention,
  updateCompanyImageRetention,
} from './attendance-image-retention-api'

/** PUT the account default. The answer is the whole screen — it replaces the cache. */
export function useUpdateAccountImageRetention() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: RetentionPayload) => updateAccountImageRetention(payload),
    onSuccess: (screen) => {
      queryClient.setQueryData(queryKeys.attendanceImageRetention.all, screen)
    },
  })
}

/** PUT one company's override. The answer is that company's row — swapped in place. */
export function useUpdateCompanyImageRetention() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ companyId, payload }: { companyId: number; payload: RetentionPayload }) =>
      updateCompanyImageRetention(companyId, payload),
    onSuccess: (row) => {
      queryClient.setQueryData<AttendanceImageRetention>(
        queryKeys.attendanceImageRetention.all,
        (screen) => (screen ? replaceCompanyRetention(screen, row) : screen),
      )
    },
  })
}
