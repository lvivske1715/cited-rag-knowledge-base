import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { EvaluationResponse } from '../../types';

export function useRunEvaluation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiClient.post<{ run: NonNullable<EvaluationResponse['latestRun']> }>(
        apiPaths.quality.runs(),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.quality.evaluation() }),
  });
}
