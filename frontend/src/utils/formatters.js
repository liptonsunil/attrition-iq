export function formatPct(value, decimals = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `${Number(value).toFixed(decimals)}%`;
}

export function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  return `$${Math.round(Number(value)).toLocaleString()}`;
}

export function formatTenure(years) {
  if (years === null || years === undefined || Number.isNaN(Number(years))) {
    return '—';
  }
  return `${Number(years).toFixed(1)} yrs`;
}
