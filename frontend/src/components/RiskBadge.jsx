export function RiskBadge({ category, size = 'sm' }) {
  const styles = {
    High: 'bg-red-50 text-red-700 border-red-200',
    Medium: 'bg-amber-50 text-amber-700 border-amber-200',
    Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };

  const dots = {
    High: 'bg-red-500',
    Medium: 'bg-amber-500',
    Low: 'bg-emerald-500',
  };

  const sizeClass =
    size === 'md'
      ? 'px-2.5 py-1 text-xs font-semibold'
      : 'px-2 py-0.5 text-xs font-medium';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${
        styles[category] || styles.Low
      } ${sizeClass}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[category] || dots.Low}`} />
      {category}
    </span>
  );
}

export function getRiskBarClass(category) {
  if (category === 'High') return 'bg-red-500';
  if (category === 'Medium') return 'bg-amber-500';
  return 'bg-emerald-500';
}

export function getRiskColorHex(category) {
  if (category === 'High') return '#dc2626';
  if (category === 'Medium') return '#d97706';
  return '#16a34a';
}
