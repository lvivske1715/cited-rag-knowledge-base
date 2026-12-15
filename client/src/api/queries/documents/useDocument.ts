import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { DocumentDetailResponse } from '../../types';

const IN_PROGRESS = new Set(['queued', 'processing']);

export function useDocument(documentId: string) {
  return useQuery({
    queryKey: queryKeys.documents.detail(documentId),
    queryFn: () => apiClient.get<DocumentDetailResponse>(apiPaths.documents.get(documentId)),
    enabled: Boolean(documentId),
    refetchInterval: (query) =>
      IN_PROGRESS.has(query.state.data?.document.status ?? '') ? 2000 : false,
  });
}
