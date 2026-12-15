/**
 * REST API Client - Typed fetch utilities
 * Replaces tRPC with standard REST calls
 */

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type PayloadGuard<T> = (value: unknown) => value is T;

interface FetchOptions<T = unknown> extends RequestInit {
  params?: Record<string, string | number | boolean | null | undefined>;
  validate?: PayloadGuard<T> | undefined;
}

function isJsonPayload<T>(value: unknown, validate?: PayloadGuard<T>): value is T {
  return validate ? validate(value) : value !== undefined;
}

async function fetchApi<T>(endpoint: string, options: FetchOptions<T> = {}): Promise<T> {
  const { params, validate, ...fetchOptions } = options;

  // Build URL with query params
  let url = endpoint;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const headers: HeadersInit =
    Array.isArray(fetchOptions.headers) || fetchOptions.headers instanceof Headers
      ? fetchOptions.headers
      : {
          'Content-Type': 'application/json',
          ...(fetchOptions.headers ?? {}),
        };

  const response = await fetch(url, {
    ...fetchOptions,
    headers,
    credentials: 'include', // Include cookies for session auth
  });

  if (!response.ok) {
    let errorData: unknown;
    try {
      errorData = await response.json();
    } catch {
      errorData = await response.text();
    }
    const errorMessage = typeof errorData === 'object' && errorData !== null && 'message' in errorData && typeof errorData.message === 'string'
      ? errorData.message
      : response.statusText;
    throw new ApiError(
      errorMessage || response.statusText,
      response.status,
      errorData
    );
  }

  // Handle empty responses
  const text = await response.text();
  const parsed: unknown = JSON.parse(text || '{}');
  if (!isJsonPayload<T>(parsed, validate)) {
    throw new ApiError('Invalid JSON payload', response.status, parsed);
  }
  return parsed;
}

// HTTP method helpers
export const api = {
  get: <T>(endpoint: string, params?: Record<string, string | number | boolean | null | undefined>) =>
    fetchApi<T>(endpoint, { method: 'GET', ...(params !== undefined ? { params } : {}) }),

  post: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'POST',
      ...(data ? { body: JSON.stringify(data) } : {}),
    }),

  put: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'PUT',
      ...(data ? { body: JSON.stringify(data) } : {}),
    }),

  patch: <T>(endpoint: string, data?: unknown) =>
    fetchApi<T>(endpoint, {
      method: 'PATCH',
      ...(data ? { body: JSON.stringify(data) } : {}),
    }),

  delete: <T>(endpoint: string) =>
    fetchApi<T>(endpoint, { method: 'DELETE' }),
};

// Query key factory for React Query cache management
export const queryKeys = {
  // Ideas
  ideas: {
    all: ['ideas'] as const,
    list: (params?: { page?: number; limit?: number }) => ['ideas', 'list', params] as const,
    detail: (id: string) => ['ideas', 'detail', id] as const,
    votes: (ideaId: string) => ['ideas', 'votes', ideaId] as const,
    stats: () => ['ideas', 'stats'] as const,
  },

  // Events
  events: {
    all: ['events'] as const,
    list: (params?: { page?: number; limit?: number }) => ['events', 'list', params] as const,
    detail: (id: string) => ['events', 'detail', id] as const,
    inscriptions: (eventId: string) => ['events', 'inscriptions', eventId] as const,
    stats: () => ['events', 'stats'] as const,
    operations: (eventId: string) => ['events', 'operations', eventId] as const,
  },

  // Loans
  loans: {
    all: ['loans'] as const,
    list: (params?: { page?: number; limit?: number; search?: string }) => ['loans', 'list', params] as const,
    listAll: (params?: { page?: number; limit?: number; search?: string }) => ['loans', 'listAll', params] as const,
    detail: (id: string) => ['loans', 'detail', id] as const,
  },

  // Members
  members: {
    all: ['members'] as const,
    list: (params?: Record<string, unknown>) => ['members', 'list', params] as const,
    detail: (email: string) => ['members', 'detail', email] as const,
    tags: {
      all: ['members', 'tags'] as const,
      list: (params?: Record<string, unknown>) => ['members', 'tags', 'list', params] as const,
      detail: (id: string) => ['members', 'tags', 'detail', id] as const,
    },
    tasks: {
      all: ['members', 'tasks'] as const,
      list: (params?: Record<string, unknown>) => ['members', 'tasks', 'list', params] as const,
      byMember: (email: string) => ['members', 'tasks', 'byMember', email] as const,
      detail: (id: string) => ['members', 'tasks', 'detail', id] as const,
    },
    relations: {
      all: ['members', 'relations'] as const,
      list: (params?: Record<string, unknown>) => ['members', 'relations', 'list', params] as const,
      detail: (id: string) => ['members', 'relations', 'detail', id] as const,
    },
    groups: {
      all: ['members', 'groups'] as const,
      list: (params?: Record<string, unknown>) => ['members', 'groups', 'list', params] as const,
      detail: (id: string) => ['members', 'groups', 'detail', id] as const,
      summary: (params?: Record<string, unknown>) => ['members', 'groups', 'summary', params] as const,
    },
  },

  // Patrons
  patrons: {
    all: ['patrons'] as const,
    list: (params?: Record<string, unknown>) => ['patrons', 'list', params] as const,
    detail: (id: string) => ['patrons', 'detail', id] as const,
  },

  // Forms / surveys
  forms: {
    all: ['forms'] as const,
    list: (params?: Record<string, unknown>) => ['forms', 'list', params] as const,
    detail: (id: string) => ['forms', 'detail', id] as const,
    responses: (id: string) => ['forms', 'responses', id] as const,
    stats: (id: string) => ['forms', 'stats', id] as const,
    public: (slug: string) => ['forms', 'public', slug] as const,
  },

  // Trainings
  trainings: {
    all: ['trainings'] as const,
    list: (params?: Record<string, unknown>) => ['trainings', 'list', params] as const,
    detail: (id: string) => ['trainings', 'detail', id] as const,
    public: () => ['trainings', 'public'] as const,
    interests: (params?: Record<string, unknown>) => ['trainings', 'interests', params] as const,
    syncRuns: (params?: Record<string, unknown>) => ['trainings', 'sync-runs', params] as const,
  },

  // Federation / regional network
  federation: {
    all: ['federation'] as const,
    overview: () => ['federation', 'overview'] as const,
    networks: () => ['federation', 'networks'] as const,
    organizations: () => ['federation', 'organizations'] as const,
    relations: () => ['federation', 'relations'] as const,
    syndications: (params?: Record<string, unknown>) => ['federation', 'syndications', params] as const,
    formSyndications: (params?: Record<string, unknown>) => ['federation', 'forms', 'syndications', params] as const,
    formResponsesSummary: (formId: string) => ['federation', 'forms', 'responses-summary', formId] as const,
    agenda: (params?: Record<string, unknown>) => ['federation', 'agenda', params] as const,
  },

  // Audit
  audit: {
    logs: (params?: Record<string, unknown>) => ['audit', 'logs', params] as const,
  },

  // Integrations
  integrations: {
    all: ['integrations'] as const,
    providers: () => ['integrations', 'providers'] as const,
    accounts: (params?: Record<string, unknown>) => ['integrations', 'accounts', params] as const,
    syncRuns: (params?: Record<string, unknown>) => ['integrations', 'syncRuns', params] as const,
    webhookDeliveries: (params?: Record<string, unknown>) => ['integrations', 'webhookDeliveries', params] as const,
  },

  // Automations
  automations: {
    all: ['automations'] as const,
    workflows: (params?: Record<string, unknown>) => ['automations', 'workflows', params] as const,
    runs: (params?: Record<string, unknown>) => ['automations', 'runs', params] as const,
    run: (id: string) => ['automations', 'runs', id] as const,
  },

  // Financial
  financial: {
    all: ['financial'] as const,
    budgets: (params?: Record<string, unknown>) => ['financial', 'budgets', params] as const,
    expenses: (params?: Record<string, unknown>) => ['financial', 'expenses', params] as const,
    categories: (params?: Record<string, unknown>) => ['financial', 'categories', params] as const,
    forecasts: (params?: Record<string, unknown>) => ['financial', 'forecasts', params] as const,
    kpis: (params?: Record<string, unknown>) => ['financial', 'kpis', params] as const,
    budgetStats: (params?: Record<string, unknown>) => ['financial', 'budgetStats', params] as const,
    expenseStats: (params?: Record<string, unknown>) => ['financial', 'expenseStats', params] as const,
  },

  // Admin
  admin: {
    all: ['admin'] as const,
    stats: () => ['admin', 'stats'] as const,
    users: () => ['admin', 'users'] as const,
    administrators: {
      all: ['admin', 'administrators'] as const,
      list: () => ['admin', 'administrators', 'list'] as const,
    },
    memberStatuses: (params?: { category?: string; isActive?: boolean }) =>
      ['admin', 'memberStatuses', params] as const,
  },

  // Auth
  auth: {
    user: () => ['auth', 'user'] as const,
  },

  // Tracking
  tracking: {
    all: ['tracking'] as const,
    dashboard: () => ['tracking', 'dashboard'] as const,
    metrics: (params?: Record<string, unknown>) => ['tracking', 'metrics', params] as const,
    alerts: (params?: Record<string, unknown>) => ['tracking', 'alerts', params] as const,
  },
};

// Type definitions for API responses
export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// Administrator types
export interface Administrator {
  email: string;
  firstName: string;
  lastName: string;
  role: 'super_admin' | 'ideas_reader' | 'ideas_manager' | 'events_reader' | 'events_manager';
  status: 'pending' | 'active' | 'inactive';
  isActive: boolean;
  addedBy?: string;
  notificationEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdminFormData {
  email: string;
  firstName: string;
  lastName: string;
  role: string;
}

export interface EditAdminFormData {
  firstName: string;
  lastName: string;
  notificationEmail?: string;
}
