export default function Loading() {
  return (
    <div style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: '20px 16px 64px' }} aria-busy="true" aria-label="Loading">
      <div style={{ width: '60%', height: 24, borderRadius: 6, marginBottom: 12 }} className="animate-shimmer" />
      <div style={{ width: '100%', height: 36, borderRadius: 8, marginBottom: 16 }} className="animate-shimmer" />
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} style={{ height: 40, borderRadius: 6, marginBottom: 4 }} className="animate-shimmer" />
      ))}
    </div>
  );
}
