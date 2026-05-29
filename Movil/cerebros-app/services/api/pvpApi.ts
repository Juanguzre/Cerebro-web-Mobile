// services/api/pvpApi.ts

import { type RequestFn } from '@/services/apiServices';

export type PvpApi = ReturnType<typeof createPvpApi>;

export type RemotePvpRanking = {
  elo?: number;
  victorias?: number;
  derrotas?: number;
  [key: string]: unknown;
};

export type RemotePvpMatch = {
  matchId?: string;
  estado?: string;
  [key: string]: unknown;
};

export function createPvpApi(request: RequestFn) {
  return {
    getMyPvpRanking(accessToken: string) {
      return request<RemotePvpRanking>('ranking/me', {
        method: 'GET',
        baseUrl: 'pvp',
        token: accessToken,
      });
    },

    createMatch(payload: Record<string, unknown> = {}, accessToken: string) {
      return request<RemotePvpMatch>('match', {
        method: 'POST',
        baseUrl: 'pvp',
        token: accessToken,
        body: payload,
      });
    },

    joinMatch(matchId: string, payload: Record<string, unknown> = {}, accessToken: string) {
      return request<RemotePvpMatch>(`match/${matchId}/join`, {
        method: 'POST',
        baseUrl: 'pvp',
        token: accessToken,
        body: payload,
      });
    },

    joinMatchByCode(payload: Record<string, unknown> = {}, accessToken: string) {
      return request<RemotePvpMatch>('match/join-by-code', {
        method: 'POST',
        baseUrl: 'pvp',
        token: accessToken,
        body: payload,
      });
    },

    getMatch(matchId: string, accessToken: string, signal?: AbortSignal) {
      return request<RemotePvpMatch>(`match/${matchId}`, {
        method: 'GET',
        baseUrl: 'pvp',
        token: accessToken,
        signal,
      });
    },

    makeMove(matchId: string, payload: Record<string, unknown>, accessToken: string) {
      return request(`match/${matchId}/move`, {
        method: 'POST',
        baseUrl: 'pvp',
        token: accessToken,
        body: payload,
      });
    },

    forfeitMatch(matchId: string, accessToken: string) {
      return request(`match/${matchId}/forfeit`, {
        method: 'POST',
        baseUrl: 'pvp',
        token: accessToken,
      });
    },

    pvpLogin(credentials: Record<string, unknown>) {
      return request('login', {
        method: 'POST',
        baseUrl: 'pvp-auth',
        body: credentials,
      });
    },

    pvpRefresh(refreshToken: string) {
      return request('refresh', {
        method: 'POST',
        baseUrl: 'pvp-auth',
        skipAuthRefresh: true,
        body: { refreshToken },
      });
    },

    pvpVerifyToken(accessToken: string) {
      return request('verify-token', {
        method: 'GET',
        baseUrl: 'pvp-auth',
        token: accessToken,
      });
    },

    pvpLogout(accessToken: string) {
      return request('logout', {
        method: 'POST',
        baseUrl: 'pvp-auth',
        token: accessToken,
      });
    },

    pvpSignupDirect(payload: Record<string, unknown>) {
      return request('signup-direct', {
        method: 'POST',
        baseUrl: 'pvp-auth',
        body: payload,
      });
    },

    getWebhookSubscriptions(accessToken: string) {
      return request('subscriptions', {
        method: 'GET',
        baseUrl: 'pvp-webhook',
        token: accessToken,
      });
    },

    subscribePvpWebhook(payload: Record<string, unknown>, accessToken: string) {
      return request('subscribe', {
        method: 'POST',
        baseUrl: 'pvp-webhook',
        token: accessToken,
        body: payload,
      });
    },

    unsubscribePvpWebhook(subscriptionId: string, accessToken: string) {
      return request(`subscribe/${subscriptionId}`, {
        method: 'DELETE',
        baseUrl: 'pvp-webhook',
        token: accessToken,
      });
    },
  };
}

