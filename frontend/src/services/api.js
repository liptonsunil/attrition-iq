export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch {
    throw new Error(
      `Unable to reach the AttritionIQ API at ${API_BASE_URL}. Confirm the FastAPI server is running.`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    if (!response.ok) {
      throw new Error(`API error (${response.status}): unexpected non-JSON response.`);
    }
    throw new Error('Received an invalid non-JSON response from the server.');
  }

  if (!response.ok) {
    const detail =
      typeof data?.detail === 'string'
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail.map((d) => d.msg).join('; ')
          : `Request failed with status ${response.status}`;
    throw new Error(detail);
  }

  return data;
}

export function fetchHealth() {
  return request('/health');
}

export function fetchMetrics() {
  return request('/metrics');
}

export function fetchEmployees({
  department,
  risk_category,
  search,
  page = 1,
  page_size = 20,
} = {}) {
  const params = new URLSearchParams();
  if (department && department !== 'All') params.set('department', department);
  if (risk_category && risk_category !== 'All') {
    params.set('risk_category', risk_category);
  }
  if (search && search.trim()) params.set('search', search.trim());
  params.set('page', String(page));
  params.set('page_size', String(page_size));

  return request(`/employees?${params.toString()}`);
}

export function predictAttrition(attributes) {
  return request('/predict', {
    method: 'POST',
    body: JSON.stringify(attributes),
  });
}

export function simulateRetention(payload) {
  return request('/simulate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
