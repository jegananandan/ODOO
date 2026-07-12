import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Automatically inject JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('assetflow_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle auth failure
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('assetflow_token');
      // If we are not already on login, redirect
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authService = {
  login: async (formData: FormData) => {
    // login needs application/x-www-form-urlencoded format
    const response = await axios.post(`${API_BASE_URL}/auth/login`, formData, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    return response.data;
  },
  signup: async (userData: any) => {
    const response = await api.post('/auth/signup', userData);
    return response.data;
  },
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
};

export const userService = {
  list: async (search?: string, role?: string) => {
    const params: any = {};
    if (search) params.search = search;
    if (role) params.role = role;
    const response = await api.get('/users', { params });
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },
  update: async (id: string, userData: any) => {
    const response = await api.put(`/users/${id}`, userData);
    return response.data;
  },
  updateRole: async (id: string, role: string) => {
    const response = await api.put(`/users/${id}/role`, { role });
    return response.data;
  },
  getByDepartment: async (deptId: string) => {
    const response = await api.get(`/users/department/${deptId}`);
    return response.data;
  },
};

export const departmentService = {
  list: async () => {
    const response = await api.get('/departments');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/departments/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/departments', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/departments/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/departments/${id}`);
    return response.data;
  },
};

export const categoryService = {
  list: async () => {
    const response = await api.get('/categories');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/categories/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/categories', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/categories/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/categories/${id}`);
    return response.data;
  },
};

export const assetService = {
  list: async (filters?: {
    search?: string;
    status_filter?: string;
    category_id?: string;
    department_id?: string;
    sort_by?: string;
    sort_order?: string;
  }) => {
    const response = await api.get('/assets', { params: filters });
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/assets/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/assets', data);
    return response.data;
  },
  update: async (id: string, data: any) => {
    const response = await api.put(`/assets/${id}`, data);
    return response.data;
  },
  delete: async (id: string) => {
    const response = await api.delete(`/assets/${id}`);
    return response.data;
  },
  uploadImage: async (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/assets/${id}/image`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },
  getQRUrl: (id: string) => {
    return `${API_BASE_URL}/assets/${id}/qrcode`;
  },
  getHistory: async (id: string) => {
    const response = await api.get(`/assets/${id}/history`);
    return response.data;
  },
};

export const allocationService = {
  list: async () => {
    const response = await api.get('/allocations');
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/allocations', data);
    return response.data;
  },
  return: async (id: string) => {
    const response = await api.post(`/allocations/${id}/return`);
    return response.data;
  },
  transfer: async (data: any) => {
    const response = await api.post('/allocations/transfer', data);
    return response.data;
  },
};

export const bookingService = {
  list: async () => {
    const response = await api.get('/bookings');
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/bookings', data);
    return response.data;
  },
  cancel: async (id: string) => {
    const response = await api.put(`/bookings/${id}/cancel`);
    return response.data;
  },
};

export const maintenanceService = {
  list: async () => {
    const response = await api.get('/maintenance');
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/maintenance', data);
    return response.data;
  },
  updateStatus: async (id: string, data: { status: string; technician_name?: string; notes?: string; cost?: number }) => {
    const response = await api.put(`/maintenance/${id}/status`, data);
    return response.data;
  },
};

export const auditService = {
  list: async () => {
    const response = await api.get('/audits');
    return response.data;
  },
  get: async (id: string) => {
    const response = await api.get(`/audits/${id}`);
    return response.data;
  },
  create: async (data: any) => {
    const response = await api.post('/audits', data);
    return response.data;
  },
  verifyItem: async (itemId: string, data: any) => {
    const response = await api.post(`/audits/items/${itemId}/verify`, data);
    return response.data;
  },
  getDiscrepancies: async (id: string) => {
    const response = await api.get(`/audits/${id}/discrepancies`);
    return response.data;
  },
  complete: async (id: string) => {
    const response = await api.post(`/audits/${id}/complete`);
    return response.data;
  },
};

export const notificationService = {
  list: async () => {
    const response = await api.get('/notifications');
    return response.data;
  },
  markRead: async (id: string) => {
    const response = await api.put(`/notifications/${id}/read`);
    return response.data;
  },
  markAllRead: async () => {
    const response = await api.put('/notifications/read-all');
    return response.data;
  },
};

export const reportService = {
  getKPIs: async () => {
    const response = await api.get('/reports/kpis');
    return response.data;
  },
  getUtilization: async () => {
    const response = await api.get('/reports/utilization');
    return response.data;
  },
  getDepartmentStats: async () => {
    const response = await api.get('/reports/department');
    return response.data;
  },
  getMaintenanceStats: async () => {
    const response = await api.get('/reports/maintenance');
    return response.data;
  },
  getBookingsHeatmap: async () => {
    const response = await api.get('/reports/bookings-heatmap');
    return response.data;
  },
  getActivityLogs: async (skip = 0, limit = 100) => {
    const response = await api.get('/reports/activity-logs', { params: { skip, limit } });
    return response.data;
  },
};

export default api;
