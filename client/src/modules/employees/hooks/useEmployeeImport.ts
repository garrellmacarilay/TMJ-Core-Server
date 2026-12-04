import { useMutation, useQueryClient } from '@tanstack/react-query'
import { commitEmployeeImport, previewEmployeeImport } from '../api/employee-import.api'
import { invalidateWorkerViews } from './useHrRecords'

/** Check a file and report what an import would do. Writes nothing, so nothing is refreshed. */
export function usePreviewEmployeeImport() {
  return useMutation({ mutationFn: (file: File) => previewEmployeeImport(file) })
}

/** Apply a previewed file. Refreshes every worker view an import can change. */
export function useCommitEmployeeImport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ file, sha256 }: { file: File; sha256: string }) => commitEmployeeImport(file, sha256),
    onSuccess: () => invalidateWorkerViews(queryClient),
  })
}
