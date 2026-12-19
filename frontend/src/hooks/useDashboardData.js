import { useCallback, useEffect, useState } from 'react';
import {
  fetchActiveDataset,
  fetchEmployees,
  fetchHealth,
  fetchMetrics,
} from '../services/api';

export function useDashboardData(enabled = true) {
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [topEmployees, setTopEmployees] = useState([]);
  const [datasetStatus, setDatasetStatus] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError('');
    try {
      const [healthRes, metricsRes, rosterRes, datasetRes] = await Promise.all([
        fetchHealth(),
        fetchMetrics(),
        fetchEmployees({ page: 1, page_size: 100 }),
        fetchActiveDataset(),
      ]);
      setHealth(healthRes);
      setMetrics(metricsRes);
      setTopEmployees(rosterRes.employees || []);
      setDatasetStatus(datasetRes);
    } catch (err) {
      setError(err.message || 'Failed to connect to AttritionIQ backend.');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      refresh();
    }
  }, [enabled, refresh]);

  return {
    health,
    metrics,
    topEmployees,
    datasetStatus,
    loading,
    error,
    refresh,
  };
}
