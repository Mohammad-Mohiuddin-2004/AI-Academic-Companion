const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('aac_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('aac_token', token);
  } else {
    localStorage.removeItem('aac_token');
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    if (res.status === 401 && path !== '/api/auth/login') {
      setToken(null);
      window.dispatchEvent(new Event('aac:unauthorized'));
    }
    const msg = data?.detail || `Request failed (${res.status})`;
    const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  // Auth
  register: (body) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/api/auth/me'),
  updateMe: (body) => request('/api/auth/me', { method: 'PUT', body: JSON.stringify(body) }),

  // Dashboard & Recommendations
  getDashboard: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/api/dashboard${qs ? `?${qs}` : ''}`);
  },
  getRecommendations: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/api/dashboard/recommendations${qs ? `?${qs}` : ''}`);
  },

  // Subjects
  listSubjects: () => request('/api/subjects'),
  createSubject: (body) => request('/api/subjects', { method: 'POST', body: JSON.stringify(body) }),
  updateSubject: (id, body) => request(`/api/subjects/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSubject: (id) => request(`/api/subjects/${id}`, { method: 'DELETE' }),

  // Tasks & Assignments
  listTasks: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return request(`/api/tasks${qs ? `?${qs}` : ''}`);
  },
  createTask: (body) => request('/api/tasks', { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (id, body) => request(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTask: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
  breakdownTask: (id) => request(`/api/tasks/${id}/breakdown`, { method: 'POST' }),
  addSubtask: (taskId, body) => request(`/api/tasks/${taskId}/subtasks`, { method: 'POST', body: JSON.stringify(body) }),
  updateSubtask: (taskId, subtaskId, body) =>
    request(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSubtask: (taskId, subtaskId) =>
    request(`/api/tasks/${taskId}/subtasks/${subtaskId}`, { method: 'DELETE' }),

  // Exams
  listExams: () => request('/api/exams'),
  createExam: (body) => request('/api/exams', { method: 'POST', body: JSON.stringify(body) }),
  updateExam: (id, body) => request(`/api/exams/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteExam: (id) => request(`/api/exams/${id}`, { method: 'DELETE' }),
  addTopic: (examId, body) => request(`/api/exams/${examId}/topics`, { method: 'POST', body: JSON.stringify(body) }),
  updateTopic: (examId, topicId, body) =>
    request(`/api/exams/${examId}/topics/${topicId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTopic: (examId, topicId) =>
    request(`/api/exams/${examId}/topics/${topicId}`, { method: 'DELETE' }),
  getExamStrategy: (examId) => request(`/api/exams/${examId}/strategy`),

  // Schedule
  getSchedule: (startDate, endDate) =>
    request(`/api/schedule?start_date=${startDate}&end_date=${endDate || startDate}`),
  getAvailability: (dateStr) => request(`/api/schedule/availability?target_date=${dateStr}`),
  saveAvailability: (body) => request('/api/schedule/availability', { method: 'PUT', body: JSON.stringify(body) }),
  generateSchedule: (dateStr) => request(`/api/schedule/generate?target_date=${dateStr}`, { method: 'POST' }),
  createScheduleBlock: (body) => request('/api/schedule', { method: 'POST', body: JSON.stringify(body) }),
  updateScheduleBlock: (id, body) => request(`/api/schedule/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteScheduleBlock: (id) => request(`/api/schedule/${id}`, { method: 'DELETE' }),

  // Focus Sessions
  listSessions: () => request('/api/focus/sessions'),
  logSession: (body) => request('/api/focus/sessions', { method: 'POST', body: JSON.stringify(body) }),

  // Well-being
  listCheckins: () => request('/api/wellbeing/checkins'),
  createCheckin: (body) => request('/api/wellbeing/checkins', { method: 'POST', body: JSON.stringify(body) }),

  // Analytics
  getAnalytics: () => request('/api/analytics'),

  // Chat
  getAIStatus: () => request('/api/chat/status'),
  getChatHistory: (sessionId = 'default') => request(`/api/chat/history?session_id=${sessionId}`),
  sendChatMessage: (message, sessionId = 'default') =>
    request('/api/chat/message', { method: 'POST', body: JSON.stringify({ message, session_id: sessionId }) }),
  clearChatHistory: (sessionId = 'default') =>
    request(`/api/chat/history?session_id=${sessionId}`, { method: 'DELETE' }),

  // Notifications
  listNotifications: () => request('/api/notifications'),
  markNotificationRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PUT' }),
  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'PUT' }),
};
