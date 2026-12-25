/** 24h change: "—" when unknown, "0" when the rating did not move. */
export default function Delta({ value }: { value: number | null | undefined }) {
  const tone = value == null || value === 0 ? 'flat' : value > 0 ? 'up' : 'down';
  return <span className={`delta delta-${tone}`}>{value == null ? '—' : value > 0 ? `+${value}` : value}</span>;
}
