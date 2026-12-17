import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { getRiskColorHex } from './RiskBadge';

export default function RiskDistributionChart({ data, onSelectCategory }) {
  const chartData = (data || []).map((item) => ({
    ...item,
    color: getRiskColorHex(item.category),
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Risk Distribution
        </h2>
        <p className="text-xs text-slate-500">
          Low (&lt;30%), Medium (30–59%), High (≥60%)
        </p>
      </div>

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="count"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={76}
              paddingAngle={3}
              onClick={(entry) => onSelectCategory?.(entry.category)}
              className="cursor-pointer"
            >
              {chartData.map((entry) => (
                <Cell key={entry.category} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, name) => [`${value} employees`, `${name} Risk`]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 space-y-2">
        {chartData.map((item) => (
          <button
            key={item.category}
            type="button"
            onClick={() => onSelectCategory?.(item.category)}
            className="flex w-full items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs transition hover:border-slate-300 hover:bg-slate-50"
          >
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-medium text-slate-700">
                {item.category} Risk
              </span>
            </div>
            <div className="flex items-center gap-2 tabular-nums">
              <span className="font-semibold text-slate-900">{item.count}</span>
              <span className="text-slate-400">({item.percentage}%)</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
