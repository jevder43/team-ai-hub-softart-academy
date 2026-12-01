export type UserRole = 'owner' | 'backend' | 'frontend' | 'pm' | 'qa' | 'designer';
export type ToolStatus = 'pending' | 'approved' | 'rejected';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  two_factor_enabled: boolean;
}
export interface Lookup { id: number; name: string; }
export interface AudienceRole { id: number; code: string; label: string; }
export interface CatalogOptions { categories: Lookup[]; audience_roles: AudienceRole[]; tags: Lookup[]; }
export interface ToolScreenshot { id: number; name: string; url: string; }
export interface AiTool {
  id: number;
  name: string;
  summary: string;
  description: string | null;
  usage_instructions: string | null;
  practical_examples: string | null;
  website_url: string;
  documentation_url: string | null;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  status: ToolStatus;
  rejection_reason?: string | null;
  created_by: number;
  creator?: { id: number; name: string };
  categories: Lookup[];
  tags: Lookup[];
  screenshots: ToolScreenshot[];
  audience_roles: AudienceRole[];
  created_at: string;
}
export interface ToolPayload {
  name: string;
  summary: string;
  description: string | null;
  usage_instructions: string | null;
  practical_examples: string | null;
  website_url: string;
  documentation_url: string | null;
  difficulty: AiTool['difficulty'];
  category_ids: number[];
  tags: string[];
  audience_role_ids: number[];
}
export interface Page<T> {
  data: T[];
  meta: { current_page: number; last_page: number; total: number };
}
export interface DashboardData {
  approved_count: number;
  my_submissions: number;
  pending_count: number | null;
}
export interface AuditEntry {
  id: number;
  action: string;
  ai_tool_id: number | null;
  created_at: string;
  user: { id: number; name: string } | null;
}

export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly errors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
  }
}

// Browser communicates only with the Next.js origin (port 8200).
// next.config.js proxies /backend/* to the Laravel service on the Docker network.
const BASE = '/backend';

async function csrf(): Promise<string> {
  const response = await fetch(`${BASE}/api/csrf`, { credentials: 'same-origin', cache: 'no-store' });
  if (!response.ok) throw new ApiError(response.status, 'Не може да се зареди защитата на формуляра.');
  const body: { token: string } = await response.json();
  return body.token;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-CSRF-TOKEN', await csrf());
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options, headers, credentials: 'same-origin', cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Неуспешна връзка. Провери Docker контейнерите.');
  }
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = body && typeof body === 'object' ? body as { message?: string; errors?: Record<string, string[]> } : null;
    throw new ApiError(response.status, parsed?.message ?? (response.status === 401 ? 'Необходим е вход.' : 'Грешка от сървъра.'), parsed?.errors);
  }
  return body as T;
}

export const login = (email: string, password: string) => api<{ user?: CurrentUser; requires_two_factor: boolean }>('/api/login', {
  method: 'POST', body: JSON.stringify({ email, password }),
});
export const verifyLogin = (code: string) => api<{ user: CurrentUser }>('/api/two-factor/challenge', {
  method: 'POST', body: JSON.stringify({ code }),
});
export const logout = () => api<{ message: string }>('/api/logout', { method: 'POST' });
export const getUser = () => api<CurrentUser>('/api/me');
export const getOptions = () => api<CatalogOptions>('/api/catalog/options');
export const getDashboard = () => api<DashboardData>('/api/dashboard');
export const addCategory = (name: string) => api<Lookup>('/api/categories', {
  method: 'POST', body: JSON.stringify({ name }),
});
export const getTool = (id: number) => api<{ data: AiTool }>(`/api/ai-tools/${id}`);
export const saveTool = (data: ToolPayload, id?: number) => api<{ data: AiTool }>(
  id ? `/api/ai-tools/${id}` : '/api/ai-tools',
  { method: id ? 'PUT' : 'POST', body: JSON.stringify(data) },
);
export const uploadScreenshots = (id: number, files: File[]) => {
  const form = new FormData();
  files.forEach(file => form.append('screenshots[]', file));
  return api<{ message: string; count: number }>(`/api/ai-tools/${id}/screenshots`, { method: 'POST', body: form });
};
export const deleteScreenshot = (toolId: number, screenshotId: number) => api<void>(
  `/api/ai-tools/${toolId}/screenshots/${screenshotId}`, { method: 'DELETE' },
);
export const deleteTool = (id: number) => api<void>(`/api/ai-tools/${id}`, { method: 'DELETE' });
export const beginTwoFactor = () => api<{ secret: string; otpauth_uri: string }>('/api/two-factor/setup', { method: 'POST' });
export const confirmTwoFactor = (code: string) => api<{ message: string; recovery_codes: string[] }>('/api/two-factor/confirm', {
  method: 'POST', body: JSON.stringify({ code }),
});
export const disableTwoFactor = (password: string, code: string) => api<{ message: string }>('/api/two-factor/disable', {
  method: 'POST', body: JSON.stringify({ password, code }),
});
export const decideTool = (id: number, decision: 'approved' | 'rejected', reason = '') => api<{ message: string; status: ToolStatus }>(
  `/api/admin/tools/${id}/decision`, { method: 'POST', body: JSON.stringify({ decision, reason }) },
);
export interface AuditFilters {
  action?: string;
  user_id?: string;
  ai_tool_id?: string;
  from?: string;
  to?: string;
  page?: number;
}
export const getActivity = (filters: AuditFilters = {}) => {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== '' && value != null) query.set(key, String(value)); });
  return api<Page<AuditEntry>>(`/api/admin/activity?${query}`);
};
export interface AdminUser { id: number; name: string; email: string; role: UserRole; created_at?: string; }
export const getAdminUsers = () => api<{ data: AdminUser[] }>('/api/admin/users');
export interface NewUserPayload { name: string; email: string; role: UserRole; password: string; password_confirmation: string; }
export const createAdminUser = (data: NewUserPayload) => api<{ message: string; data: AdminUser }>(
  '/api/admin/users', { method: 'POST', body: JSON.stringify(data) },
);

// Day 10: authenticated reviews and per-user 1-5 star ratings.
export interface ToolReview {
  id: number;
  rating: number;
  comment: string | null;
  user_id: number;
  author: string;
  created_at: string;
}
export interface ReviewsResponse {
  summary: { average: number | null; count: number };
  mine: ToolReview | null;
  data: ToolReview[];
  meta: { current_page: number; last_page: number; total: number };
}
export const getReviews = (toolId: number, page = 1) =>
  api<ReviewsResponse>(`/api/ai-tools/${toolId}/reviews?page=${page}`);
export const saveReview = (toolId: number, rating: number, comment: string) =>
  api<{ message: string; data: ToolReview }>(`/api/ai-tools/${toolId}/reviews`, {
    method: 'POST', body: JSON.stringify({ rating, comment }),
  });
export const deleteMyReview = (toolId: number) =>
  api<void>(`/api/ai-tools/${toolId}/reviews/mine`, { method: 'DELETE' });
