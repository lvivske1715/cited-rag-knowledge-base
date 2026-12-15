import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';

export function useDeleteEvaluationCase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (caseId: string) => apiClient.delete<void>(apiPaths.quality.case(caseId)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.quality.evaluation() }),
  });
}
