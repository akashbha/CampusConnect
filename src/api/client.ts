const configuredApiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const API_BASE = configuredApiOrigin ? `${configuredApiOrigin}/api` : '/api';

class ApiClient {
  private accessToken: string | null = null;
  private refreshPromise: Promise<boolean> | null = null;

  constructor() {
    // In-memory only
  }

  public setTokens(tokens: { accessToken: string }) {
    this.accessToken = tokens.accessToken;
  }

  public clearTokens() {
    this.accessToken = null;
  }

  public getAccessToken(): string | null {
    return this.accessToken;
  }

  public async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ success: boolean; data?: T; error?: { code: string; message: string; email?: string; retryAfterSeconds?: number }; message?: string }> {
    const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers as Record<string, string>),
    };
    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    const mergedOptions: RequestInit = {
      ...options,
      headers,
      credentials: 'include',
    };

    const skipRefresh =
      endpoint.includes('/auth/refresh') ||
      endpoint.includes('/auth/login') ||
      endpoint.includes('/auth/register') ||
      endpoint.includes('/auth/logout');

    try {
      let res = await fetch(url, mergedOptions);

      // If token expired (401), try refreshing token once (deduplicated across concurrent calls)
      if (res.status === 401 && !skipRefresh) {
        const refreshed = await this.tryRefreshToken();
        if (refreshed) {
          headers['Authorization'] = `Bearer ${this.accessToken}`;
          mergedOptions.headers = headers;
          res = await fetch(url, mergedOptions);
        }
      }

      if (res.status === 204) {
        return { success: true };
      }

      const contentType = res.headers.get('content-type') || '';
      const isJson = contentType.includes('application/json');
      const json = isJson ? await res.json() : null;

      if (!res.ok) {
        return {
          success: false,
          error: json?.error || {
            code: 'HTTP_ERROR',
            message: json?.message || `Request failed (${res.status})`,
          },
        };
      }

      if (!isJson) {
        return {
          success: false,
          error: { code: 'INVALID_RESPONSE', message: 'Unexpected non-JSON response from server.' },
        };
      }

      return json;
    } catch (err: any) {
      return {
        success: false,
        error: { code: 'NETWORK_ERROR', message: err.message || 'Unable to connect to server.' },
      };
    }
  }

  public refreshSession(): Promise<boolean> {
    return this.tryRefreshToken();
  }

  private tryRefreshToken(): Promise<boolean> {
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data?.tokens) {
            this.setTokens(data.data.tokens);
            return true;
          }
        }
      } catch {
        // ignore
      }
      this.clearTokens();
      return false;
    })().finally(() => {
      this.refreshPromise = null;
    });
    return this.refreshPromise;
  }

  // Convenience methods
  public get<T = any>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  public post<T = any>(endpoint: string, body?: any) {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public patch<T = any>(endpoint: string, body?: any) {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public put<T = any>(endpoint: string, body?: any) {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  public delete<T = any>(endpoint: string) {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const api = new ApiClient();
