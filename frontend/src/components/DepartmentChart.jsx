import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{label}</p>
      <div className="mt-1.5 space-y-1 text-slate-600">
        <p>
          Observed Attrition:{' '}
          <span className="font-semibold text-blue-600">
            {row.attrition_rate_pct}%
          </span>
        </p>
        <p>
          Avg Predicted Risk:{' '}
          <span className="font-semibold text-slate-800">
            {row.avg_predicted_risk_pct}%
          </span>
        </p>
        <p>
          Employees: <span className="font-medium text-slate-900">{row.employee_count}</span>{' '}
          ({row.high_risk_count} high risk)
        </p>
      </div>
    </div>
  );
}

export default function DepartmentChart({ data }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-slate-900">
          Department Analytics — Attrition Rate
        </h2>
        <p className="text-xs text-slate-500">
          Observed attrition rate vs. mean model-predicted probability by department
        </p>
      </div>
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="department"
              tick={{ fontSize: 11, fill: '#475569' }}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
            />
            <YAxis
              unit="%"
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar
              dataKey="attrition_rate_pct"
              name="Observed Attrition %"
              fill="#2563eb"
              radius={[4, 4, 0, 0]}
              barSize={20}
            />
            <Bar
              dataKey="avg_predicted_risk_pct"
              name="Mean Predicted Risk %"
              fill="#94a3b8"
              radius={[4, 4, 0, 0]}
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
