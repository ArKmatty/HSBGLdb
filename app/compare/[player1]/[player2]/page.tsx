import type { Metadata } from 'next';
import CompareClient from './CompareClient';

// Any pair of names makes a page: useful to visitors, not to a search index
export const metadata: Metadata = { title: 'Compare players', robots: { index: false, follow: true } };

// ISR: compare pages are client-rendered but the HTML shell is cached at the CDN
export const revalidate = 3600;

// Return an empty array to enable runtime ISR for all compare paths
export function generateStaticParams() {
  return [];
}

export default function ComparePage() {
  return <CompareClient />;
}
