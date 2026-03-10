const API_BASE = '/api';

const getHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
  };
};

const handleResponse = async (res: Response) => {
  if (res.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = '/login';
    throw new Error('Sessão expirada. Por favor, faça login novamente.');
  }
  return res.json();
};

export const api = {
  async checkEmail(email: string) {
    const res = await fetch(`${API_BASE}/auth/check-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) throw new Error('E-mail não encontrado');
    return res.json();
  },

  async setPassword(email: string, password: string) {
    const res = await fetch(`${API_BASE}/auth/set-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error('Falha ao definir senha');
    return res.json();
  },

  async login(email: string, password: string) {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error('Credenciais inválidas');
    return res.json();
  },

  async getAnalysts() {
    const res = await fetch(`${API_BASE}/analysts`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async createAnalyst(data: any) {
    const res = await fetch(`${API_BASE}/analysts`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async updateAnalyst(id: number, data: any) {
    const res = await fetch(`${API_BASE}/analysts/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async getAnalyst(id: number) {
    const res = await fetch(`${API_BASE}/analysts/${id}`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async getSupervisors() {
    const res = await fetch(`${API_BASE}/supervisors`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async createSupervisor(data: any) {
    const res = await fetch(`${API_BASE}/supervisors`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async updateSupervisor(id: number, data: any) {
    const res = await fetch(`${API_BASE}/supervisors/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteSupervisor(id: number) {
    const res = await fetch(`${API_BASE}/supervisors/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getAnalyses() {
    const res = await fetch(`${API_BASE}/analyses`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async createAnalysis(data: any) {
    const res = await fetch(`${API_BASE}/analyses`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async updateAnalysis(id: number, data: any) {
    const res = await fetch(`${API_BASE}/analyses/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async deleteAnalysis(id: number) {
    const res = await fetch(`${API_BASE}/analyses/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
    return handleResponse(res);
  },

  async getLogs() {
    const res = await fetch(`${API_BASE}/logs`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async getUsers() {
    const res = await fetch(`${API_BASE}/users`, { headers: getHeaders() });
    return handleResponse(res);
  },

  async createUser(data: any) {
    const res = await fetch(`${API_BASE}/users`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data),
    });
    return handleResponse(res);
  },

  async getDashboard(params?: { track?: string; analyst_id?: string; supervisor_name?: string; start_date?: string; end_date?: string }) {
    const query = params ? `?${new URLSearchParams(params as any).toString()}` : '';
    const res = await fetch(`${API_BASE}/reports/dashboard${query}`, { headers: getHeaders() });
    return handleResponse(res);
  },
};
