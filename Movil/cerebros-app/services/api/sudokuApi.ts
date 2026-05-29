// services/api/sudokuApi.ts

import { type RequestFn } from '@/services/apiServices';

export type SudokuApi = ReturnType<typeof createSudokuApi>;

export type RemoteGameSession = {
  sessionId?: string;
  juegoId?: string;
  puntaje?: number;
  resultado?: string;
  [key: string]: unknown;
};

export type RemoteGameStats = {
  elo?: number;
  partidasJugadas?: number;
  [key: string]: unknown;
};

export type RemoteSeedConfig = {
  seed?: number | string;
  seedId?: string;
  huecos?: number | string;
};

export type RemoteBestTimes = {
  mejoresTiempos?: {
    dificultad?: string;
    tiempo?: number | null;
  }[];
  usuarioId?: string;
};

export type RemoteActiveProgress = {
  snapshot?: unknown;
  [key: string]: unknown;
};

export function createSudokuApi(request: RequestFn) {
  return {
    getSudokuSeed(accessToken: string, difficultyLabel: string) {
      const query = new URLSearchParams({
        dificultad: String(difficultyLabel || '').trim(),
      });

      return request<RemoteSeedConfig>(
        `game-sessions/sudoku-seed?${query.toString()}`,
        {
          method: 'GET',
          baseUrl: 'auth',
          token: accessToken,
        },
      );
    },

    getActiveSudokuProgress(accessToken: string) {
      return request<RemoteActiveProgress>('game-progress/sudoku/active', {
        method: 'GET',
        baseUrl: 'auth',
        token: accessToken,
      });
    },

    upsertActiveSudokuProgress(
      accessToken: string,
      payload: Record<string, unknown>,
      options: { keepalive?: boolean; skipAuthRefresh?: boolean } = {},
    ) {
      return request('game-progress/sudoku/active', {
        method: 'PUT',
        baseUrl: 'auth',
        token: accessToken,
        keepalive: Boolean(options.keepalive),
        skipAuthRefresh: Boolean(options.skipAuthRefresh),
        body: payload,
      });
    },

    closeActiveSudokuProgress(
      accessToken: string,
      estado = 'descartada',
      options: { keepalive?: boolean; skipAuthRefresh?: boolean } = {},
    ) {
      return request('game-progress/sudoku/active/close', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        keepalive: Boolean(options.keepalive),
        skipAuthRefresh: Boolean(options.skipAuthRefresh),
        body: { estado },
      });
    },

    createGameSession(
      accessToken: string,
      payload: Record<string, unknown>,
    ) {
      return request<RemoteGameSession>('game-sessions', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: payload,
      });
    },

    getMyGameStats(accessToken: string, gameId: string) {
      return request<RemoteGameStats>('game-stats/me', {
        method: 'POST',
        baseUrl: 'auth',
        token: accessToken,
        body: { juegoId: gameId },
      });
    },

    getBestSudokuTimesByDifficulty(accessToken: string, userId: string) {
      const query = new URLSearchParams({
        usuarioId: String(userId || '').trim(),
      });

      return request<RemoteBestTimes>(
        `game-stats/best-times-by-difficulty?${query.toString()}`,
        {
          method: 'GET',
          baseUrl: 'auth',
          token: accessToken,
        },
      );
    },

    getLatestGameSession(
      accessToken: string,
      gameId: string,
         options: {
        excludeSessionId?: string;
        excludePlayedAt?: string;
      } = {},
    ) {
      const normalizedGameId = String(gameId || '').trim();
      const excludeSessionId = String(options.excludeSessionId || '').trim();
      const excludePlayedAt = String(options.excludePlayedAt || '').trim();
      const query = new URLSearchParams({ juegoId: normalizedGameId });

      if (excludeSessionId) {
        query.set('excludeSessionId', excludeSessionId);
      }

      if (excludePlayedAt) {
        query.set('excludePlayedAt', excludePlayedAt);
      }

      return request<RemoteGameSession>(
        `game-sessions/latest?${query.toString()}`,
        {
          method: 'GET',
          baseUrl: 'auth',
          token: accessToken,
        },
      );
    },
  };
}

