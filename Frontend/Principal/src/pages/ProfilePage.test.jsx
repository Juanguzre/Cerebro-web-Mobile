import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProfilePage from './ProfilePage.jsx'

const { mockAuth, mockApiClient } = vi.hoisted(() => ({
  mockAuth: {
    isAuthenticated: true,
    user: {
      sub: 'user-123',
      email: 'jose@example.com',
    },
    accessToken: 'token-c1',
  },
  mockApiClient: {
    getMyProfile: vi.fn(),
    getMyAchievements: vi.fn(),
    getMyGameStats: vi.fn(),
    getTournamentResultsByUser: vi.fn(),
    getMyTournamentHistory: vi.fn(),
    getMyPvpRanking: vi.fn(),
    updateProfileFrame: vi.fn(),
  },
}))

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('../services/apiClient.js', () => ({
  apiClient: mockApiClient,
}))

vi.mock('../components/ProfileCard.jsx', () => ({
  default: ({
    profileData,
    profileModeStats,
    isAuthenticated,
    unlockedBadges,
    selectedFrame,
    activeMode,
    onModeChange,
    onFrameChange,
  }) => (
    <section data-testid="profile-card">
      <h3>{profileData.name}</h3>
      <p>Nivel {profileData.nivel}</p>
      <p>XP {profileData.experiencia}</p>
      <p>Racha {profileData.rachaActual}</p>
      <p>{isAuthenticated ? 'Cuenta activa' : 'Invitado'}</p>
      <p data-testid="selected-frame">{selectedFrame}</p>
      <p data-testid="unlocked-badges">
        {Array.from(unlockedBadges || []).sort().join(',')}
      </p>
      <p data-testid="active-mode">{activeMode}</p>
      <ul>
        {(profileModeStats[activeMode] || []).map((stat) => (
          <li key={stat}>{stat}</li>
        ))}
      </ul>
      <button type="button" onClick={() => onModeChange('torneos')}>
        Ver torneos
      </button>
      <button type="button" onClick={() => onFrameChange('frame-gold')}>
        Guardar marco
      </button>
    </section>
  ),
}))

function renderPage() {
  return render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>,
  )
}

describe('ProfilePage PersonalTracking', () => {
  beforeEach(() => {
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-123',
      email: 'jose@example.com',
    }
    mockAuth.accessToken = 'token-c1'

    Object.values(mockApiClient).forEach((mock) => mock.mockReset())
    mockApiClient.getMyProfile.mockResolvedValue({
      nivel: 8,
      experiencia: 75,
      rachaActual: 6,
      marco: 'frame-gold',
    })
    mockApiClient.getMyAchievements.mockResolvedValue([
      { logroId: 'jNVlXBxVZ4Ik' },
    ])
    mockApiClient.getMyGameStats.mockResolvedValue({
      elo: 620,
      partidasJugadas: 5,
    })
    mockApiClient.getTournamentResultsByUser.mockResolvedValue([
      { torneoId: 'torneo-1', puntaje: 300 },
      { torneoId: 'torneo-2', puntaje: 150 },
    ])
    mockApiClient.getMyTournamentHistory.mockResolvedValue([
      {
        _id: 'torneo-1',
        nombre: 'Copa Final',
        estado: 'FINALIZADO',
        tipo: 'SUDOKU',
        miPuntaje: 300,
        miTiempo: 125,
        miPosicion: 2,
      },
    ])
    mockApiClient.getMyPvpRanking.mockResolvedValue({
      elo: 915,
      victorias: 3,
      derrotas: 1,
    })
    mockApiClient.updateProfileFrame.mockResolvedValue({})
  })

  it('loads PersonalTracking data and shows profile, sudoku stats and unlocked badges', async () => {
    renderPage()

    expect(screen.getByText('jose')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText('Nivel 8')).toBeInTheDocument()
      expect(screen.getByText('Racha 6')).toBeInTheDocument()
      expect(screen.getByText('Partidas jugadas: 5')).toBeInTheDocument()
      expect(screen.getByText('Elo: 620')).toBeInTheDocument()
      expect(screen.getByText('Liga: Plata')).toBeInTheDocument()
    })

    expect(screen.getByTestId('selected-frame')).toHaveTextContent('frame-platinum')
    expect(screen.getByTestId('unlocked-badges')).toHaveTextContent('first-game')
    expect(screen.getByTestId('unlocked-badges')).toHaveTextContent('five-games')
    expect(screen.getByTestId('unlocked-badges')).toHaveTextContent('score-over-500')

    expect(mockApiClient.getMyProfile).toHaveBeenCalledWith('token-c1')
    expect(mockApiClient.getMyAchievements).toHaveBeenCalledWith('token-c1')
    expect(mockApiClient.getMyGameStats).toHaveBeenCalledWith(
      'token-c1',
      'uVsB-k2rjora',
    )
  })

  it('shows tournament tracking history and persists the selected frame', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Ver torneos' }))

    await waitFor(() => {
      expect(screen.getByText('Torneos jugados: 2')).toBeInTheDocument()
      expect(screen.getByText('Participaciones: 2')).toBeInTheDocument()
      expect(screen.getByText('Mejor puntaje: 300')).toBeInTheDocument()
      expect(screen.getByText('Puntaje promedio: 225')).toBeInTheDocument()
      expect(screen.getByText('Copa Final')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Guardar marco' }))

    expect(mockApiClient.getTournamentResultsByUser).toHaveBeenCalledWith(
      'user-123',
      'token-c1',
    )
    expect(mockApiClient.getMyTournamentHistory).toHaveBeenCalledWith('token-c1')
    expect(mockApiClient.updateProfileFrame).toHaveBeenCalledWith(
      'token-c1',
      'frame-gold',
    )
  })

  it('keeps guest defaults and avoids remote calls when the user is not authenticated', async () => {
    mockAuth.isAuthenticated = false
    mockAuth.user = null
    mockAuth.accessToken = null

    renderPage()

    expect(screen.getByText('Invitado#0001')).toBeInTheDocument()
    expect(screen.getByText('Invitado')).toBeInTheDocument()

    await waitFor(() => {
      expect(mockApiClient.getMyProfile).not.toHaveBeenCalled()
      expect(mockApiClient.getMyGameStats).not.toHaveBeenCalled()
      expect(mockApiClient.getMyAchievements).not.toHaveBeenCalled()
    })
  })
})
