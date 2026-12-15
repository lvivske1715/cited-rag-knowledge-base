import { getLinksFromPaths } from '@/lib/getLinksFromPaths';

export const Paths = {
  index: '/',
  login: 'login',
  chat: {
    index: 'chat',
  },
  documents: {
    index: 'documents',
  },
  quality: {
    index: 'quality',
  },
} as const;

export const Links = getLinksFromPaths(Paths);

export function documentHref(documentId: string, passageId?: string) {
  const href = `${Links.documents.index}/${documentId}`;

  return passageId ? `${href}?passage=${passageId}#passage-${passageId}` : href;
}

export function chatHref(conversationId?: string | null) {
  return conversationId ? `${Links.chat.index}?c=${conversationId}` : Links.chat.index;
}

export function documentFileHref(documentId: string) {
  return `/api/documents/${documentId}/file`;
}
