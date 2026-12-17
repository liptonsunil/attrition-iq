import {
  AlertTriangle,
  BrainCircuit,
  Info,
  TrendingDown,
  Users,
} from 'lucide-react';
import DepartmentChart from '../components/DepartmentChart';
import KpiCard from '../components/KpiCard';
import RiskDistributionChart from '../components/RiskDistributionChart';
import { formatPct } from '../utils/formatters';

export default function OverviewPage({
  metrics,
  onNavigateRosterWithRisk,
}) {
  if (!metrics) return null;

  const topDepts = (metrics.attrition_by_department || []).slice(0, 3);
  const highRiskShare = metrics.total_employees
    ? ((metrics.high_risk_count / metrics.total_employees) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Overall Attrition Rate"
          value={formatPct(metrics.overall_attrition_rate_pct)}
          subtext={`${metrics.attrition_count} departures in dataset`}
          icon={TrendingDown}
          accent="blue"
        />
        <KpiCard
          title="Total Employees"
          value={metrics.total_employees.toLocaleString()}
          subtext={`Across ${metrics.departments.length} departments`}
          icon={Users}
          accent="slate"
        />
        <KpiCard
          title="High-Risk Employees"
          value={metrics.high_risk_count.toLocaleString()}
          subtext={`${highRiskShare}% of workforce (≥60% probability)`}
          icon={AlertTriangle}
          accent="red"
          onClick={() => onNavigateRosterWithRisk('High')}
        />
        <KpiCard
          title="Model ROC-AUC"
          value={metrics.roc_auc.toFixed(3)}
          subtext={`${metrics.selected_model} · Acc ${(metrics.accuracy * 100).toFixed(1)}%`}
          icon={BrainCircuit}
          accent="green"
        />
      </div>

      {/* Main Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DepartmentChart data={metrics.attrition_by_department} />
        </div>
        <div>
          <RiskDistributionChart
            data={metrics.risk_distribution}
            onSelectCategory={onNavigateRosterWithRisk}
          />
        </div>
      </div>

      {/* Additional Insights */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Higher Attrition Departments */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Elevated Attrition Departments
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Departments with the highest observed turnover rates
          </p>
          <div className="mt-4 space-y-3">
            {topDepts.map((dept, index) => (
              <div
                key={dept.department}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {index + 1}. {dept.department}
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    {dept.employee_count} staff · {dept.high_risk_count} high risk
                  </span>
                </div>
                <span className="font-semibold text-blue-600 tabular-nums">
                  {dept.attrition_rate_pct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Workforce & Risk Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Workforce Summary
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Cohort risk segmentation and mean flight-risk score
          </p>
          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Mean Predicted Risk</dt>
              <dd className="font-semibold text-slate-900 tabular-nums">
                {formatPct(metrics.avg_predicted_risk_pct)}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Low Risk (&lt;30%)</dt>
              <dd className="font-semibold text-emerald-700 tabular-nums">
                {metrics.low_risk_count} employees
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Medium Risk (30–59%)</dt>
              <dd className="font-semibold text-amber-700 tabular-nums">
                {metrics.medium_risk_count} employees
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">High Risk (≥60%)</dt>
              <dd className="font-semibold text-red-700 tabular-nums">
                {metrics.high_risk_count} employees
              </dd>
            </div>
          </dl>
        </div>

        {/* Model Evaluation Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Holdout Model Evaluation
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Selected pipeline: {metrics.selected_model}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="text-slate-500">Accuracy</span>
              <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
                {(metrics.accuracy * 100).toFixed(1)}%
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="text-slate-500">ROC-AUC</span>
              <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
                {metrics.roc_auc.toFixed(3)}
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="text-slate-500">Precision / Recall</span>
              <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
                {(metrics.precision * 100).toFixed(0)}% / {(metrics.recall * 100).toFixed(0)}%
              </span>
            </div>
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="text-slate-500">F1-Score</span>
              <span className="mt-0.5 block font-semibold text-slate-900 tabular-nums">
                {metrics.f1_score.toFixed(3)}
              </span>
            </div>
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{metrics.dataset_notice}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
