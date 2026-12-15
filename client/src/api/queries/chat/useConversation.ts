import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';
import type { ConversationDetailResponse } from '../../types';

export function useConversation(conversationId: string | null) {
  return useQuery({
    queryKey: queryKeys.chat.conversation(conversationId ?? ''),
    queryFn: () =>
      apiClient.get<ConversationDetailResponse>(apiPaths.chat.conversation(conversationId!)),
    enabled: Boolean(conversationId),
    staleTime: 60_000,
  });
}
