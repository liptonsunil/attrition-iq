import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
} from 'lucide-react';
import EmployeeDetailDrawer from '../components/EmployeeDetailDrawer';
import { RiskBadge, getRiskBarClass } from '../components/RiskBadge';
import { fetchEmployees } from '../services/api';
import { formatCurrency, formatPct, formatTenure } from '../utils/formatters';

const PAGE_SIZE = 15;

export default function EarlyWarningPage({
  departments,
  riskFilter,
  onRiskFilterChange,
  onOpenSimulator,
}) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [data, setData] = useState({
    total: 0,
    page: 1,
    page_size: PAGE_SIZE,
    total_pages: 1,
    employees: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadRoster = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchEmployees({
        department: departmentFilter,
        risk_category: riskFilter,
        search: debouncedSearch,
        page,
        page_size: PAGE_SIZE,
      });
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load employee roster.');
    } finally {
      setLoading(false);
    }
  }, [departmentFilter, riskFilter, debouncedSearch, page]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const handleRiskChange = (category) => {
    onRiskFilterChange(category);
    setPage(1);
  };

  const handleDeptChange = (dept) => {
    setDepartmentFilter(dept);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[230px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by employee ID (e.g. EMP-1042), role, or department..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => handleDeptChange(e.target.value)}
            aria-label="Filter by department"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="All">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {['All', 'High', 'Medium', 'Low'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleRiskChange(cat)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                  riskFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {data.total} matching
          </span>
        </div>
      </div>

      {/* API Error State */}
      {error && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadRoster}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-red-700 shadow-xs hover:bg-red-100"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs ${
            selectedEmployee ? 'lg:col-span-7 xl:col-span-8' : 'lg:col-span-12'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Job Role</th>
                  <th className="px-4 py-3">Job Level</th>
                  <th className="px-4 py-3">Tenure</th>
                  <th className="px-4 py-3">Monthly Income</th>
                  <th className="px-4 py-3">Attrition Probability</th>
                  <th className="px-4 py-3">Risk Category</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-14 text-center text-sm text-slate-500">
                      <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
                      Loading risk-ranked employee roster...
                    </td>
                  </tr>
                ) : data.employees.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-14 text-center text-sm text-slate-500">
                      No employees match your current search or filter criteria.
                    </td>
                  </tr>
                ) : (
                  data.employees.map((emp) => {
                    const isSelected =
                      selectedEmployee?.employee_id === emp.employee_id;
                    return (
                      <tr
                        key={emp.employee_id}
                        onClick={() => setSelectedEmployee(emp)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3 font-semibold whitespace-nowrap text-slate-900">
                          {emp.employee_id}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                          {emp.department}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {emp.job_role}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                          {emp.job_level}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600 tabular-nums">
                          {formatTenure(emp.tenure_years)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700 tabular-nums">
                          {formatCurrency(emp.monthly_income)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${getRiskBarClass(
                                  emp.risk_category
                                )}`}
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.round(emp.predicted_attrition_probability)
                                  )}%`,
                                }}
                              />
                            </div>
                            <span className="text-xs font-semibold text-slate-900 tabular-nums">
                              {formatPct(emp.predicted_attrition_probability)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <RiskBadge category={emp.risk_category} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEmployee(emp);
                            }}
                            className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="tabular-nums">
              Page {data.page} of {data.total_pages} ({data.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.total_pages || loading}
                onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {selectedEmployee && (
          <div className="lg:col-span-5 xl:col-span-4">
            <EmployeeDetailDrawer
              employee={selectedEmployee}
              onClose={() => setSelectedEmployee(null)}
              onOpenSimulator={onOpenSimulator}
            />
          </div>
        )}
      </div>
    </div>
  );
}
