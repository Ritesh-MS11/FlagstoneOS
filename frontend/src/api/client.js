const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export class ApiError extends Error {
  constructor(status, error, message, timestamp) {
    super(message || error || `HTTP ${status}`);
    this.status = status;
    this.error = error;
    this.timestamp = timestamp;
  }
}

export async function apiRequest(path, { method = 'GET', body, userId } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (userId !== undefined && userId !== null) {
    headers['X-User-Id'] = String(userId);
  }
  const token = sessionStorage.getItem('flagstone_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const hasToken = Boolean(sessionStorage.getItem('flagstone_token'));
    const hasUser = Boolean(sessionStorage.getItem('flagstone_user'));
    if ((res.status === 401 || (res.status === 403 && !hasToken)) && !path.startsWith('/auth/') && (hasToken || hasUser)) {
      sessionStorage.removeItem('flagstone_token');
      sessionStorage.removeItem('flagstone_user');
      localStorage.removeItem('flagstone_token');
      localStorage.removeItem('flagstone_user');
      window.location.reload();
    }
    let errData = {};
    try {
      errData = await res.json();
    } catch {
      errData = { status: res.status, error: res.statusText, message: res.statusText };
    }
    throw new ApiError(
      errData.status || res.status,
      errData.error || res.statusText,
      errData.message || `Request failed with status ${res.status}`,
      errData.timestamp
    );
  }

  const text = await res.text();
  return text ? JSON.parse(text) : null;
}
