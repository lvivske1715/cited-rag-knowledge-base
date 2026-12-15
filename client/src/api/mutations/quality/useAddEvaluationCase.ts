import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { EvaluationCase, EvaluationCaseInput } from '../../types';

export function useAddEvaluationCase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: EvaluationCaseInput) =>
      apiClient.post<{ case: EvaluationCase }>(apiPaths.quality.cases(), input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.quality.evaluation() }),
  });
}
