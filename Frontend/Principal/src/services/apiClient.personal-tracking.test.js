import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient, authStorage } from './apiClient.js'

function jsonResponse(payload = { ok: true }) {
  return {
    ok: true,
    status: 200,
    text: vi.fn().mockResolvedValue(JSON.stringify(payload)),
  }
}

function getFetchCall(index) {
  const call = fetch.mock.calls[index]
  return {
    url: call[0],
    options: call[1],
  }
}

describe('apiClient PersonalTracking', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse()))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('builds profile, stats, achievements and streak requests with the auth token', async () => {
    authStorage.setSession({ c1AccessToken: 'stored-c1-token' })

    await apiClient.getMyProfile('explicit-token')
    await apiClient.getMyGameStats('explicit-token', 'uVsB-k2rjora')
    await apiClient.getMyAchievements('explicit-token')
    await apiClient.updateProfileFrame('explicit-token', 'frame-gold')
    await apiClient.importGuestProgress('explicit-token', {
      profile: { nivel: 2, experiencia: 45 },
    })
    await apiClient.unlockAchievement('explicit-token', 'jNVlXBxVZ4Ik')
    await apiClient.addExperience('explicit-token', 75)
    await apiClient.increaseStreak('explicit-token')
    await apiClient.resetStreak('explicit-token')

    expect(fetch).toHaveBeenCalledTimes(9)

    expect(getFetchCall(0)).toMatchObject({
      url: '/api/profiles/me',
      options: {
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer stored-c1-token',
        }),
      },
    })
    expect(getFetchCall(1)).toMatchObject({
      url: '/api/game-stats/me',
      options: {
        method: 'POST',
        body: JSON.stringify({ juegoId: 'uVsB-k2rjora' }),
      },
    })
    expect(getFetchCall(2)).toMatchObject({
      url: '/api/achievements/me',
      options: { method: 'GET' },
    })
    expect(getFetchCall(3)).toMatchObject({
      url: '/api/profiles/marco',
      options: {
        method: 'PATCH',
        body: JSON.stringify({ marco: 'frame-gold' }),
      },
    })
    expect(getFetchCall(4)).toMatchObject({
      url: '/api/profiles/import-guest-progress',
      options: {
        method: 'POST',
        body: JSON.stringify({
          profile: { nivel: 2, experiencia: 45 },
        }),
      },
    })
    expect(getFetchCall(5)).toMatchObject({
      url: '/api/achievements/unlock',
      options: {
        method: 'POST',
        body: JSON.stringify({ logroId: 'jNVlXBxVZ4Ik' }),
      },
    })
    expect(getFetchCall(6)).toMatchObject({
      url: '/api/profiles/add-experience',
      options: {
        method: 'POST',
        body: JSON.stringify({ experiencia: 75 }),
      },
    })
    expect(getFetchCall(7)).toMatchObject({
      url: '/api/streaks/increase',
      options: { method: 'POST' },
    })
    expect(getFetchCall(8)).toMatchObject({
      url: '/api/streaks/reset',
      options: { method: 'POST' },
    })
  })

  it('builds game session and sudoku progress requests with query params and keepalive options', async () => {
    await apiClient.createGameSession('token-c1', {
      juegoId: 'uVsB-k2rjora',
      resultado: 'victoria',
    })
    await apiClient.getLatestGameSession('token-c1', 'uVsB-k2rjora', {
      excludeSessionId: 'session-1',
      excludePlayedAt: '2026-05-14T10:00:00.000Z',
    })
    await apiClient.getSudokuSeed('token-c1', ' Difícil ')
    await apiClient.getActiveSudokuProgress('token-c1')
    await apiClient.upsertActiveSudokuProgress(
      'token-c1',
      { puzzleId: 'puzzle-1', progreso: { celdas: 12 } },
      { keepalive: true, skipAuthRefresh: true },
    )
    await apiClient.closeActiveSudokuProgress('token-c1', undefined, {
      keepalive: true,
      skipAuthRefresh: true,
    })

    expect(fetch).toHaveBeenCalledTimes(6)

    expect(getFetchCall(0)).toMatchObject({
      url: '/api/game-sessions',
      options: {
        method: 'POST',
        body: JSON.stringify({
          juegoId: 'uVsB-k2rjora',
          resultado: 'victoria',
        }),
      },
    })
    expect(getFetchCall(1)).toMatchObject({
      url: '/api/game-sessions/latest?juegoId=uVsB-k2rjora&excludeSessionId=session-1&excludePlayedAt=2026-05-14T10%3A00%3A00.000Z',
      options: { method: 'GET' },
    })
    expect(getFetchCall(2)).toMatchObject({
      url: '/api/game-sessions/sudoku-seed?dificultad=Dif%C3%ADcil',
      options: { method: 'GET' },
    })
    expect(getFetchCall(3)).toMatchObject({
      url: '/api/game-progress/sudoku/active',
      options: { method: 'GET' },
    })
    expect(getFetchCall(4)).toMatchObject({
      url: '/api/game-progress/sudoku/active',
      options: {
        method: 'PUT',
        keepalive: true,
        body: JSON.stringify({
          puzzleId: 'puzzle-1',
          progreso: { celdas: 12 },
        }),
      },
    })
    expect(getFetchCall(5)).toMatchObject({
      url: '/api/game-progress/sudoku/active/close',
      options: {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ estado: 'descartada' }),
      },
    })
  })
})
