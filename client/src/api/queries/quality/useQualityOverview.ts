import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { QualityOverview, QualityPeriod } from '../../types';

export function useQualityOverview(days: QualityPeriod) {
  return useQuery({
    queryKey: queryKeys.quality.overview(days),
    queryFn: () => apiClient.get<QualityOverview>(apiPaths.quality.overview(), { days }),
    placeholderData: keepPreviousData,
  });
}
