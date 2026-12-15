import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../apiClient';
import { apiPaths } from '../../apiPaths';
import { queryKeys } from '../../queryKeys';

export function useDeleteConversation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) =>
      apiClient.delete<void>(apiPaths.chat.conversation(conversationId)),
    onSuccess: (_data, conversationId) => {
      queryClient.removeQueries({ queryKey: queryKeys.chat.conversation(conversationId) });

      return queryClient.invalidateQueries({ queryKey: queryKeys.chat.conversations() });
    },
  });
}
