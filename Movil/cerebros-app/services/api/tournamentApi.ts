// services/api/tournamentApi.ts

import { type RequestFn } from '@/services/apiServices';

export type TournamentApi = ReturnType<typeof createTournamentApi>;

export type RemoteTournament = {
  torneoId?: string;
  nombre?: string;
  estado?: string;
  [key: string]: unknown;
};

export type RemoteTournamentResult = {
  torneoId?: string;
  puntaje?: number;
  [key: string]: unknown;
};

export type RemoteTournamentParticipant = {
  usuarioId?: string;
  [key: string]: unknown;
};

export function createTournamentApi(request: RequestFn) {
  return {
    getTournaments(accessToken: string) {
      return request<RemoteTournament[]>('torneos', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    getPublicTournaments() {
      return request<RemoteTournament[]>('torneos/public', {
        method: 'GET',
        baseUrl: 'auth',
      });
    },

    getTournament(tournamentId: string, accessToken: string) {
      return request<RemoteTournament>(`torneos/${tournamentId}`, {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    getPublicTournament(tournamentId: string) {
      return request<RemoteTournament>(`torneos/public/${tournamentId}`, {
        method: 'GET',
        baseUrl: 'auth',
      });
    },

    createTournament(payload: Record<string, unknown>, accessToken: string) {
      return request<RemoteTournament>('torneos', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    updateTournament(
      tournamentId: string,
      payload: Record<string, unknown>,
      accessToken: string,
    ) {
      return request<RemoteTournament>(`torneos/${tournamentId}`, {
        method: 'PUT',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    updateTournamentState(
      tournamentId: string,
      payload: Record<string, unknown>,
      accessToken: string,
    ) {
      return request(`torneos/${tournamentId}/estado`, {
        method: 'PATCH',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    deleteTournament(tournamentId: string, accessToken: string) {
      return request(`torneos/${tournamentId}`, {
        method: 'DELETE',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    resolveTournamentByAccessCode(
      payload: Record<string, unknown>,
      accessToken: string,
    ) {
      return request('torneos/resolver-codigo', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    joinTournament(
      tournamentId: string,
      payload: Record<string, unknown> = {},
      accessToken: string,
    ) {
      return request(`torneos/${tournamentId}/unirse`, {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    getTournamentParticipants(tournamentId: string, accessToken: string) {
      return request<RemoteTournamentParticipant[]>(
        `torneos/${tournamentId}/participantes`,
        {
          method: 'GET',
          baseUrl: 'auth',
          token: accessToken,
        },
      );
    },

    getPublicTournamentParticipants(tournamentId: string) {
      return request<RemoteTournamentParticipant[]>(
        `torneos/public/${tournamentId}/participantes`,
        {
          method: 'GET',
          baseUrl: 'auth',
        },
      );
    },

    getTournamentRanking(tournamentId: string, accessToken: string) {
      return request(`torneos/${tournamentId}/ranking`, {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    getPublicTournamentRanking(tournamentId: string) {
      return request(`torneos/public/${tournamentId}/ranking`, {
        method: 'GET',
        baseUrl: 'auth',
      });
    },

    getTournamentBracket(tournamentId: string, accessToken: string) {
      return request(`torneos/${tournamentId}/bracket`, {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    getPublicTournamentBracket(tournamentId: string) {
      return request(`torneos/public/${tournamentId}/bracket`, {
        method: 'GET',
        baseUrl: 'auth',
      });
    },

    getTournamentResultsByUser(userId: string, accessToken: string) {
      return request<RemoteTournamentResult[]>(
        `torneos/usuarios/${userId}/resultados`,
        {
          method: 'GET',
          baseUrl: 'auth',
          token: accessToken,
        },
      );
    },

    getMyTournamentHistory(accessToken: string) {
      return request<RemoteTournamentResult[]>('torneos/me/historial', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    startTournamentSession(tournamentId: string, accessToken: string) {
      return request(`torneos/${tournamentId}/sesiones/iniciar`, {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    finishTournamentSession(
      tournamentId: string,
      sessionId: string,
      payload: Record<string, unknown>,
      accessToken: string,
    ) {
      return request(
        `torneos/${tournamentId}/sesiones/${sessionId}/finalizar`,
        {
          method: 'POST',
          baseUrl: 'auth',
          token: accessToken,
          body: payload,
        },
      );
    },

    advanceTournamentSeriesBoard(
      tournamentId: string,
      sessionId: string,
      payload: Record<string, unknown>,
      accessToken: string,
    ) {
      return request(
        `torneos/${tournamentId}/sesiones/${sessionId}/serie/avanzar`,
        {
          method: 'POST',
          baseUrl: 'auth',
          token: accessToken,
          body: payload,
        },
      );
    },

    openTournamentPvpMatch(tournamentId: string, accessToken: string) {
      return request(`torneos/${tournamentId}/pvp/abrir-match`, {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
      });
    },
  };
}

