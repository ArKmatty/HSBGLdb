"use client";

export function Skeleton({
  width = "100%",
  height = 16,
  radius = 6,
  style,
}: {
  width?: string | number;
  height?: string | number;
  radius?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className="animate-shimmer"
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function ChartSkeleton() {
  return (
    <div style={{ height: 'clamp(250px, 45vw, 400px)' }}>
      <Skeleton height={32} radius={8} style={{ marginBottom: 12, width: 120 }} />
      <Skeleton height="100%" radius={10} />
    </div>
  );
}
