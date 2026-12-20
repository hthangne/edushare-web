const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const TOKEN_KEY = 'edushare_bearer_jwt';

export function getAuthToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getAuthToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const msg =
      (typeof data === 'object' && data && (Array.isArray(data.message) ? data.message[0] : data.message)) ||
      `Lỗi yêu cầu (HTTP ${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  baseUrl: API_BASE,

  // Auth
  register: (payload) => apiRequest('/api/v1/auth/register', { method: 'POST', body: payload, auth: false }),
  verifyOtp: (payload) => apiRequest('/api/v1/auth/verify-otp', { method: 'POST', body: payload, auth: false }),
  resendOtp: (email) => apiRequest('/api/v1/auth/resend-otp', { method: 'POST', body: { email }, auth: false }),
  login: (payload) => apiRequest('/api/v1/auth/login', { method: 'POST', body: payload, auth: false }),
  logout: () => apiRequest('/api/v1/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/api/v1/users/me'),
  changePassword: (payload) => apiRequest('/api/v1/users/me/password', { method: 'PATCH', body: payload }),
  requestStudentVerify: (studentEmail) =>
    apiRequest('/api/v1/users/me/verify-student-email/request', {
      method: 'POST',
      body: { studentEmail },
    }),
  confirmStudentVerify: (studentEmail, otp) =>
    apiRequest('/api/v1/users/me/verify-student-email/confirm', {
      method: 'POST',
      body: { studentEmail, otp },
    }),

  // Courses
  listCourses: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/api/v1/courses${suffix}`, { auth: false });
  },
  getCourse: (id) => apiRequest(`/api/v1/courses/${id}`, { auth: false }),
  createReview: (courseId, payload) =>
    apiRequest(`/api/v1/courses/${courseId}/reviews`, { method: 'POST', body: payload }),

  // Orders & VNPay
  checkout: (payload) => apiRequest('/api/v1/orders/checkout', { method: 'POST', body: payload }),
  getMyOrders: () => apiRequest('/api/v1/orders/me'),
  getOrderByRef: (ref) => apiRequest(`/api/v1/orders/${encodeURIComponent(ref)}`),
  cancelOrder: (ref) => apiRequest(`/api/v1/orders/${encodeURIComponent(ref)}/cancel`, { method: 'POST' }),

  // Learning & Share/Pass
  getMyEnrollments: () => apiRequest('/api/v1/enrollments/me'),
  toggleProgress: (enrollmentId, lessonId) =>
    apiRequest(`/api/v1/enrollments/${enrollmentId}/progress`, { method: 'POST', body: { lessonId } }),
  issueSignedStreamUrl: (courseId, lessonId) =>
    apiRequest(`/api/v1/learning/courses/${courseId}/lessons/${lessonId}/stream-url`),
  fetchProtectedStream: (signedUrl) => apiRequest(signedUrl, { auth: false }),
  createShare: (enrollmentId, recipientEmail) =>
    apiRequest(`/api/v1/enrollments/${enrollmentId}/share`, {
      method: 'POST',
      body: recipientEmail ? { recipientEmail } : {},
    }),
  revokeShare: (enrollmentId, recipientEmail) =>
    apiRequest(`/api/v1/enrollments/${enrollmentId}/share/revoke`, {
      method: 'POST',
      body: recipientEmail ? { recipientEmail } : {},
    }),
  createPass: (enrollmentId, confirmed, recipientEmail) =>
    apiRequest(`/api/v1/enrollments/${enrollmentId}/pass`, {
      method: 'POST',
      body: { confirmed, recipientEmail },
    }),
  redeemShare: (code) => apiRequest('/api/v1/tokens/redeem-share', { method: 'POST', body: { code } }),

  // Instructor
  getInstructorOverview: () => apiRequest('/api/v1/instructor/overview'),
  createInstructorCourse: (payload) =>
    apiRequest('/api/v1/instructor/courses', { method: 'POST', body: payload }),
  saveInstructorKyc: (payload) =>
    apiRequest('/api/v1/instructor/profile/kyc', { method: 'POST', body: payload }),
  exportInstructorCsv: () => apiRequest('/api/v1/instructor/export-csv'),

  // Admin
  getAdminPendingCourses: () => apiRequest('/api/v1/admin/courses/pending'),
  reviewAdminCourse: (courseId, decision) =>
    apiRequest(`/api/v1/admin/courses/${courseId}/review`, { method: 'PATCH', body: { decision } }),
  getAdminInstructorKyc: (instructorId) => apiRequest(`/api/v1/admin/instructors/${instructorId}/kyc`),
  getAdminOrders: () => apiRequest('/api/v1/admin/orders'),
  markAdminRefund: (orderId, refundReference) =>
    apiRequest(`/api/v1/admin/orders/${orderId}/refund`, { method: 'PATCH', body: { refundReference } }),
  runAdminIntegrity: () => apiRequest('/api/v1/admin/integrity'),
  getAdminAuditLogs: () => apiRequest('/api/v1/admin/audit-logs'),
};
