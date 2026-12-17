import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  RotateCcw,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RiskBadge, getRiskColorHex } from '../components/RiskBadge';
import { simulateRetention } from '../services/api';
import { formatCurrency, formatPct } from '../utils/formatters';

export default function SimulatorPage({
  employees,
  selectedEmployeeId,
  onSelectEmployeeId,
}) {
  const [salaryIncreasePct, setSalaryIncreasePct] = useState(10);
  const [overtimeReduced, setOvertimeReduced] = useState(true);
  const [promotion, setPromotion] = useState(false);
  const [remoteDaysAdded, setRemoteDaysAdded] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedEmployee = useMemo(
    () =>
      employees.find((e) => e.employee_id === selectedEmployeeId) ||
      employees[0],
    [employees, selectedEmployeeId]
  );

  useEffect(() => {
    if (!selectedEmployeeId && employees.length > 0) {
      onSelectEmployeeId(employees[0].employee_id);
    }
  }, [employees, selectedEmployeeId, onSelectEmployeeId]);

  useEffect(() => {
    if (!selectedEmployee?.employee_id) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await simulateRetention({
          employee_id: selectedEmployee.employee_id,
          interventions: {
            salary_increase_pct: salaryIncreasePct,
            overtime_reduced: overtimeReduced,
            promotion,
            remote_days_added: remoteDaysAdded,
          },
        });
        if (!cancelled) {
          setResult(res);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Simulation request failed.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    selectedEmployee?.employee_id,
    salaryIncreasePct,
    overtimeReduced,
    promotion,
    remoteDaysAdded,
  ]);

  const handleReset = () => {
    setSalaryIncreasePct(0);
    setOvertimeReduced(false);
    setPromotion(false);
    setRemoteDaysAdded(0);
  };

  const chartData = result
    ? [
        {
          label: 'BEFORE (Baseline)',
          probability: result.baseline_probability,
          category: result.baseline_risk_category,
        },
        {
          label: 'AFTER (Simulated)',
          probability: result.simulated_probability,
          category: result.simulated_risk_category,
        },
      ]
    : [];

  const baselineIncome = selectedEmployee?.monthly_income || 0;
  const projectedIncome = Math.round(
    baselineIncome * (1 + salaryIncreasePct / 100)
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Employee & Intervention Controls */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Select Employee
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ranked by baseline predicted attrition probability
          </p>

          <select
            value={selectedEmployee?.employee_id || ''}
            onChange={(e) => onSelectEmployeeId(e.target.value)}
            aria-label="Select employee for simulation"
            className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            {employees.map((emp) => (
              <option key={emp.employee_id} value={emp.employee_id}>
                {emp.employee_id} — {emp.department} ({emp.job_role}) ·{' '}
                {emp.predicted_attrition_probability.toFixed(1)}%
              </option>
            ))}
          </select>

          {selectedEmployee && (
            <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-400">Level</span>
                <p className="font-semibold text-slate-800">
                  {selectedEmployee.job_level}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Income</span>
                <p className="font-semibold text-slate-800 tabular-nums">
                  {formatCurrency(selectedEmployee.monthly_income)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Overtime / Remote</span>
                <p className="font-semibold text-slate-800">
                  {selectedEmployee.overtime} · {selectedEmployee.remote_days_per_week}d/wk
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Proposed Retention Interventions
            </h2>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {/* Salary Increase % */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">
                  Salary Increase Percentage
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  +{salaryIncreasePct}% ({formatCurrency(projectedIncome)}/mo)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                step={1}
                value={salaryIncreasePct}
                onChange={(e) => setSalaryIncreasePct(Number(e.target.value))}
                className="mt-2 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>0%</span>
                <span>15%</span>
                <span>30%</span>
              </div>
            </div>

            {/* Additional Remote Days */}
            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-700">
                  Additional Remote Days / Week
                </label>
                <span className="font-semibold text-blue-600 tabular-nums">
                  +{remoteDaysAdded} {remoteDaysAdded === 1 ? 'day' : 'days'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={5}
                step={1}
                value={remoteDaysAdded}
                onChange={(e) => setRemoteDaysAdded(Number(e.target.value))}
                className="mt-2 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>0 days</span>
                <span>2 days</span>
                <span>5 days</span>
              </div>
            </div>

            {/* Switches */}
            <div className="space-y-2.5 pt-1">
              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                <div>
                  <span className="block text-xs font-semibold text-slate-800">
                    Reduce Overtime
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Set overtime to No and adjust work-life balance
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={overtimeReduced}
                  onChange={(e) => setOvertimeReduced(e.target.checked)}
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                <div>
                  <span className="block text-xs font-semibold text-slate-800">
                    Simulate Promotion
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Advance job level & reset promotion tenure
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={promotion}
                  onChange={(e) => setPromotion(e.target.checked)}
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Before vs After Comparison */}
      <div className="space-y-5 lg:col-span-7">
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Scenario Comparison — Before vs. After
              </h2>
              <p className="text-xs text-slate-500">
                Live model re-scoring for {result?.employee_id || 'selected employee'}
              </p>
            </div>
            {loading && (
              <span className="text-xs font-medium text-blue-600">
                Updating via API...
              </span>
            )}
          </div>

          {result && (
            <>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                {/* BEFORE Panel */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Before (Baseline)
                  </span>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-2xl font-semibold text-slate-900 tabular-nums">
                      {formatPct(result.baseline_probability)}
                    </span>
                    <RiskBadge category={result.baseline_risk_category} />
                  </div>
                </div>

                {/* AFTER Panel */}
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                  <span className="text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
                    After (Simulated)
                  </span>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-2xl font-semibold text-blue-700 tabular-nums">
                      {formatPct(result.simulated_probability)}
                    </span>
                    <RiskBadge category={result.simulated_risk_category} />
                  </div>
                </div>

                {/* Delta Panel */}
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    Predicted Change
                  </span>
                  <div className="mt-2 flex items-center gap-1.5">
                    {result.direction_of_change === 'decreased' ? (
                      <TrendingDown className="h-5 w-5 text-emerald-600" />
                    ) : result.direction_of_change === 'increased' ? (
                      <TrendingUp className="h-5 w-5 text-red-600" />
                    ) : null}
                    <span
                      className={`text-2xl font-semibold tabular-nums ${
                        result.direction_of_change === 'decreased'
                          ? 'text-emerald-700'
                          : result.direction_of_change === 'increased'
                            ? 'text-red-700'
                            : 'text-slate-700'
                      }`}
                    >
                      {result.absolute_probability_point_difference > 0 ? '+' : ''}
                      {result.absolute_probability_point_difference.toFixed(1)} pts
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 capitalize">
                    Risk {result.direction_of_change}
                  </p>
                </div>
              </div>

              {/* Comparison Chart */}
              <div className="mt-6 h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 12, right: 24, left: -12, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                      axisLine={{ stroke: '#cbd5e1' }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      unit="%"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [`${value}%`, 'Attrition Probability']}
                    />
                    <ReferenceLine
                      y={60}
                      stroke="#dc2626"
                      strokeDasharray="4 4"
                      label={{
                        value: 'High Risk (60%)',
                        position: 'insideTopRight',
                        fill: '#dc2626',
                        fontSize: 11,
                      }}
                    />
                    <ReferenceLine
                      y={30}
                      stroke="#d97706"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Medium (30%)',
                        position: 'insideTopRight',
                        fill: '#d97706',
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="probability" radius={[6, 6, 0, 0]} barSize={72}>
                      {chartData.map((entry) => (
                        <Cell
                          key={entry.label}
                          fill={getRiskColorHex(entry.category)}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>

        {/* Modified Interventions & Hypothetical Disclaimer */}
        {result && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-semibold text-slate-900">
              Modified Scenario Summary
            </h3>
            {result.applied_interventions.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No interventions active. Adjust sliders or toggles to re-score the employee profile.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {result.applied_interventions.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>{result.disclaimer}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
