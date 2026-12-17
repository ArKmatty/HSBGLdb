import CompareClient from './CompareClient';

// ISR: compare pages are client-rendered but the HTML shell is cached at the CDN
export const revalidate = 3600;

// Return an empty array to enable runtime ISR for all compare paths
export function generateStaticParams() {
  return [];
}

export default function ComparePage() {
  return <CompareClient />;
}
