export default function KpiCard({
  title,
  value,
  subtext,
  icon: Icon,
  accent = 'blue',
  onClick,
}) {
  const accentStyles = {
    blue: 'bg-blue-50 text-blue-600',
    red: 'bg-red-50 text-red-600',
    green: 'bg-emerald-50 text-emerald-600',
    slate: 'bg-slate-100 text-slate-700',
  };

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs ${
        onClick
          ? 'w-full transition hover:border-blue-300 hover:shadow-sm'
          : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">
          {title}
        </span>
        {Icon && (
          <span className={`rounded-lg p-2 ${accentStyles[accent] || accentStyles.blue}`}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </div>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </Wrapper>
  );
}
