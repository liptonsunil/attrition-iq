import {
  ArrowUpRight,
  Building2,
  Clock,
  DollarSign,
  Home,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { formatCurrency, formatPct, formatTenure } from '../utils/formatters';
import { RiskBadge, getRiskBarClass } from './RiskBadge';

export default function EmployeeDetailDrawer({
  employee,
  onClose,
  onOpenSimulator,
}) {
  if (!employee) return null;

  const drivers = employee.top_risk_drivers || [];
  const retention = employee.potential_retention_factors || [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              {employee.employee_id}
            </h3>
            <RiskBadge category={employee.risk_category} />
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Building2 className="h-3.5 w-3.5" />
            {employee.department} · {employee.job_role} ({employee.job_level})
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close employee details"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Risk Probability Bar */}
      <div className="mt-4 rounded-lg bg-slate-50 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-500 uppercase">
            Predicted Attrition Probability
          </span>
          <span className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatPct(employee.predicted_attrition_probability)}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className={`h-full rounded-full ${getRiskBarClass(employee.risk_category)}`}
            style={{
              width: `${Math.min(100, Math.round(employee.predicted_attrition_probability))}%`,
            }}
          />
        </div>
      </div>

      {/* Non-sensitive Workplace Summary */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg border border-slate-100 p-2.5">
          <span className="flex items-center gap-1 text-slate-400">
            <DollarSign className="h-3.5 w-3.5" /> Monthly Income
          </span>
          <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
            {formatCurrency(employee.monthly_income)}
          </span>
        </div>
        <div className="rounded-lg border border-slate-100 p-2.5">
          <span className="flex items-center gap-1 text-slate-400">
            <Clock className="h-3.5 w-3.5" /> Tenure / Overtime
          </span>
          <span className="mt-0.5 block font-semibold text-slate-900">
            {formatTenure(employee.tenure_years)} · OT: {employee.overtime}
          </span>
        </div>
        <div className="rounded-lg border border-slate-100 p-2.5">
          <span className="text-slate-400">Satisfaction / WLB</span>
          <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
            {employee.job_satisfaction}/4 · {employee.work_life_balance}/4
          </span>
        </div>
        <div className="rounded-lg border border-slate-100 p-2.5">
          <span className="flex items-center gap-1 text-slate-400">
            <Home className="h-3.5 w-3.5" /> Remote / Commute
          </span>
          <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
            {employee.remote_days_per_week}d/wk · {employee.distance_from_home} km
          </span>
        </div>
      </div>

      {/* Top 3 Model-Derived Risk Drivers */}
      <div className="mt-5">
        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Top Model-Derived Risk Drivers
        </h4>
        <p className="mt-0.5 text-[11px] text-slate-400">
          Statistical associations via single-feature perturbation (not causal proof)
        </p>
        <div className="mt-2.5 space-y-2">
          {drivers.length === 0 ? (
            <p className="text-xs text-slate-500">
              No elevated individual risk drivers relative to cohort baseline.
            </p>
          ) : (
            drivers.map((d) => (
              <div
                key={d.feature}
                className="rounded-lg border border-red-100 bg-red-50/40 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">{d.label}</span>
                  <span className="font-semibold text-red-700 tabular-nums">
                    +{d.probability_impact_pct.toFixed(1)} pts
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Current: {d.current_value} (baseline: {d.reference_value})
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Potential Retention Considerations */}
      <div className="mt-4">
        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
          Potential Retention Factors
        </h4>
        <div className="mt-2 space-y-2">
          {retention.length === 0 ? (
            <p className="text-xs text-slate-500">
              Consider testing compensation, workload, or hybrid flexibility scenarios below.
            </p>
          ) : (
            retention.map((r) => (
              <div
                key={r.feature}
                className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">{r.label}</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {r.probability_impact_pct.toFixed(1)} pts
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-600">
                  Current: {r.current_value} (baseline: {r.reference_value})
                </p>
              </div>
            ))
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpenSimulator(employee.employee_id)}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
      >
        <SlidersHorizontal className="h-4 w-4" />
        Open in Retention Simulator
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </div>
  );
}
