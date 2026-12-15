import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { EvaluationResponse } from '../../types';

export function useEvaluation() {
  return useQuery({
    queryKey: queryKeys.quality.evaluation(),
    queryFn: () => apiClient.get<EvaluationResponse>(apiPaths.quality.evaluation()),
  });
}
