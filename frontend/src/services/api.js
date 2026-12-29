const API_BASE = '/api/v1';

export function getStoredToken() {
  return localStorage.getItem('intellisupport_access_token');
}

export function setStoredSession({ access_token, refresh_token, user, organization }) {
  if (access_token) localStorage.setItem('intellisupport_access_token', access_token);
  if (refresh_token) localStorage.setItem('intellisupport_refresh_token', refresh_token);
  if (user) localStorage.setItem('intellisupport_user', JSON.stringify(user));
  if (organization) localStorage.setItem('intellisupport_org', JSON.stringify(organization));
}

export function clearStoredSession() {
  localStorage.removeItem('intellisupport_access_token');
  localStorage.removeItem('intellisupport_refresh_token');
  localStorage.removeItem('intellisupport_user');
  localStorage.removeItem('intellisupport_org');
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token || getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const message = data?.error?.message || `Request failed with status ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.error?.code || 'REQUEST_ERROR';
    err.details = data?.error?.details || [];
    throw err;
  }

  return data;
}

export const authApi = {
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  logout: (refreshToken) =>
    apiRequest('/auth/logout', { method: 'POST', body: refreshToken ? { refresh_token: refreshToken } : {} }),
};

export const orgApi = {
  getMe: () => apiRequest('/organizations/me'),
};

export const conversationApi = {
  list: () => apiRequest('/conversations'),
  create: (payload) => apiRequest('/conversations', { method: 'POST', body: payload }),
  close: (conversationId) =>
    apiRequest(`/conversations/${conversationId}/status`, { method: 'PATCH', body: { status: 'CLOSED' } }),
  listMessages: (conversationId) => apiRequest(`/conversations/${conversationId}/messages`),
  sendMessage: (conversationId, payload) =>
    apiRequest(`/conversations/${conversationId}/messages`, { method: 'POST', body: payload }),
};
