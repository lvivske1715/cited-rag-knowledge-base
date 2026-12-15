export const apiPaths = {
  auth: {
    login: () => '/auth/login',
    me: () => '/auth/me',
    logout: () => '/auth/logout',
  },
  organization: {
    members: () => '/organization/members',
  },
  documents: {
    list: () => '/documents',
    upload: () => '/documents',
    stats: () => '/documents/stats',
    get: (documentId: string) => `/documents/${documentId}`,
    file: (documentId: string) => `/documents/${documentId}/file`,
    retry: (documentId: string) => `/documents/${documentId}/retry`,
    remove: (documentId: string) => `/documents/${documentId}`,
  },
  chat: {
    conversations: () => '/chat/conversations',
    conversation: (conversationId: string) => `/chat/conversations/${conversationId}`,
    ask: () => '/chat/ask',
  },
  quality: {
    overview: () => '/quality/overview',
    evaluation: () => '/quality/evaluation',
    runs: () => '/quality/evaluation/runs',
    cases: () => '/quality/evaluation/cases',
    case: (caseId: string) => `/quality/evaluation/cases/${caseId}`,
  },
};
