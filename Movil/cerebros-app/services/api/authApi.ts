// services/api/authApi.ts

import { type RequestFn } from '@/services/apiServices';
import { AuthTokensResponse, VerifyTokenResponse } from '../apiServices';

export type AuthApi = ReturnType<typeof createAuthApi>;

export function createAuthApi(request: RequestFn) {
  return {
    login(credentials: Record<string, unknown>) {
      return request<AuthTokensResponse>('auth/login', {
        method: 'POST',
        baseUrl: 'auth',
        body: credentials,
      });
    },

    signup(payload: Record<string, unknown>) {
      return request<AuthTokensResponse>('auth/signup', {
        method: 'POST',
        baseUrl: 'auth',
        body: payload,
      });
    },

    logout(accessToken: string) {
      return request('auth/logout', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        skipAuthRefresh: true,
      });
    },

    refresh(refreshToken: string) {
      return request<AuthTokensResponse>('auth/refresh', {
        method: 'POST',
        baseUrl: 'auth',
        skipAuthRefresh: true,
        body: { refreshToken },
      });
    },

    verifyToken(accessToken: string, options: { headers?: HeadersInit } = {}) {
      return request<VerifyTokenResponse>('auth/verify-token', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
        skipAuthRefresh: true,
        headers: options.headers,
      });
    },

    verifyEmail(payload: Record<string, unknown>) {
      return request('auth/verify-email', {
        method: 'POST',
        baseUrl: 'auth',
        body: payload,
      });
    },

    forgotPassword(payload: Record<string, unknown>) {
      return request('auth/forgot-password', {
        method: 'POST',
        baseUrl: 'auth',
        body: payload,
      });
    },

    resetPassword(payload: Record<string, unknown>) {
      return request('auth/reset-password', {
        method: 'POST',
        baseUrl: 'auth',
        body: payload,
      });
    },
  };
}
