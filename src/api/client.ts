import { AuthTokens, User } from '../shared/types';

const API_BASE = '/api';

class ApiClient {
  private accessToken: string | null = null;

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
  ): Promise<{ success: boolean; data?: T; error?: { code: string; message: string }; message?: string }> {
    const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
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

    try {
      let res = await fetch(url, mergedOptions);

      // If token expired (401), try refreshing token once
      if (res.status === 401 && !endpoint.includes('/auth/refresh') && !endpoint.includes('/auth/login')) {
        const refreshed = await this.tryRefreshToken();
        if (refreshed) {
          headers['Authorization'] = `Bearer ${this.accessToken}`;
          mergedOptions.headers = headers;
          res = await fetch(url, mergedOptions);
        }
      }

      const json = await res.json();
      if (!res.ok) {
        return {
          success: false,
          error: json.error || { code: 'HTTP_ERROR', message: json.message || `Request failed (${res.status})` },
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

  private async tryRefreshToken(): Promise<boolean> {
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
