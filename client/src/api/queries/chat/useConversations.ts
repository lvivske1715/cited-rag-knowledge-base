import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { ConversationsResponse } from '../../types';

export function useConversations() {
  return useQuery({
    queryKey: queryKeys.chat.conversations(),
    queryFn: () => apiClient.get<ConversationsResponse>(apiPaths.chat.conversations()),
  });
}
