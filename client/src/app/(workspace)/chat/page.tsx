import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ChatPage } from '@/features/chat/components/ChatPage';

export const metadata: Metadata = { title: 'Ask' };

export default function Page() {
  return (
    <Suspense>
      <ChatPage />
    </Suspense>
  );
}
