import { useCallback, useEffect, useState } from 'react';
import { fetchEmployees, fetchHealth, fetchMetrics } from '../services/api';

export function useDashboardData() {
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [topEmployees, setTopEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [healthRes, metricsRes, rosterRes] = await Promise.all([
        fetchHealth(),
        fetchMetrics(),
        fetchEmployees({ page: 1, page_size: 100 }),
      ]);
      setHealth(healthRes);
      setMetrics(metricsRes);
      setTopEmployees(rosterRes.employees || []);
    } catch (err) {
      setError(err.message || 'Failed to connect to AttritionIQ backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    health,
    metrics,
    topEmployees,
    loading,
    error,
    refresh,
  };
}
