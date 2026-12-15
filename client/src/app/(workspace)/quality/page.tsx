import type { Metadata } from 'next';
import { QualityPage } from '@/features/quality/components/QualityPage';

export const metadata: Metadata = { title: 'Search quality' };

export default function Page() {
  return <QualityPage />;
}
