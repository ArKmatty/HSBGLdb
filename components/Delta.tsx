/** 24h change: "—" when unknown or unchanged, so real movements stand out. */
export default function Delta({ value }: { value: number | null | undefined }) {
  const tone = value == null || value === 0 ? 'flat' : value > 0 ? 'up' : 'down';
  return <span className={`delta delta-${tone}`}>{!value ? '—' : value > 0 ? `+${value}` : value}</span>;
}
