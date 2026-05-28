import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { vi } from 'vitest'
import TournamentManagePage from './TournamentManagePage.jsx'

const { mockNavigate, mockAuth, mockApiClient } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockAuth: {
    accessToken: null,
    isAuthenticated: false,
    user: null,
  },
  mockApiClient: {
    getTournament: vi.fn(),
    getPublicTournament: vi.fn(),
    getTournamentParticipants: vi.fn(),
    getPublicTournamentParticipants: vi.fn(),
    getTournamentRanking: vi.fn(),
    getPublicTournamentRanking: vi.fn(),
    getTournamentBracket: vi.fn(),
    getPublicTournamentBracket: vi.fn(),
    updateTournament: vi.fn(),
    updateTournamentState: vi.fn(),
    deleteTournament: vi.fn(),
    joinTournament: vi.fn(),
    openTournamentPvpMatch: vi.fn(),
  },
}))

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockAuth,
}))

vi.mock('../services/apiClient.js', () => ({
  apiClient: mockApiClient,
}))

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

function renderPage(initialEntry = '/torneos/torneo-1') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/torneos/:tournamentId" element={<TournamentManagePage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TournamentManagePage', () => {
  beforeEach(() => {
    mockNavigate.mockReset()
    mockAuth.accessToken = null
    mockAuth.isAuthenticated = false
    mockAuth.user = null
    Object.values(mockApiClient).forEach((fn) => fn.mockReset())
  })

  it('asks guests to sign in when they open a private invite link', async () => {
    renderPage('/torneos/torneo-1?codigo=ABC123')

    expect(
      screen.getByRole('heading', { name: /debes iniciar sesión para abrir este torneo/i }),
    ).toBeInTheDocument()
    expect(mockApiClient.getTournament).not.toHaveBeenCalled()
    expect(mockApiClient.getPublicTournament).not.toHaveBeenCalled()
  })

  it('loads authenticated private invite links with the access code', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'guest-1',
      name: 'Invitada',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-1',
      nombre: 'PvP privado',
      descripcion: 'Invitacion privada',
      tipo: 'PVP',
      estado: 'BORRADOR',
      esPublico: false,
      fechaInicio: '2026-03-29T14:00:00.000Z',
      fechaFin: '2026-03-30T14:00:00.000Z',
      creadorId: 'creator-1',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([])
    mockApiClient.getTournamentRanking.mockResolvedValue([])
    mockApiClient.getTournamentBracket.mockResolvedValue(null)

    renderPage('/torneos/torneo-1?codigo=ABC123')

    await waitFor(() => {
      expect(mockApiClient.getTournament).toHaveBeenCalledWith(
        'torneo-1',
        'token-123',
        { codigoAcceso: 'ABC123' },
      )
    })
    expect(screen.getByText('PvP privado')).toBeInTheDocument()
  })

  it('lets guests inspect public tournament details before signing in', async () => {
    mockApiClient.getPublicTournament.mockResolvedValue({
      _id: 'torneo-publico',
      nombre: 'Serie publica',
      descripcion: 'Descripcion publica',
      tipo: 'SERIE',
      estado: 'PROGRAMADO',
      esPublico: true,
      fechaInicio: '2026-03-29T14:00:00.000Z',
      fechaFin: '2026-03-30T14:00:00.000Z',
      creadorId: 'admin-1',
      configuracion: {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
      },
    })
    mockApiClient.getPublicTournamentParticipants.mockResolvedValue([])
    mockApiClient.getPublicTournamentRanking.mockResolvedValue([])

    renderPage('/torneos/torneo-publico')

    await waitFor(() => {
      expect(screen.getByText('Serie publica')).toBeInTheDocument()
    })

    expect(mockApiClient.getPublicTournament).toHaveBeenCalledWith('torneo-publico')
    expect(mockApiClient.getTournament).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /iniciar sesi/i })).toBeInTheDocument()
  })

  it('shows the current user name for participant and ranking rows when names are missing', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-1',
      name: 'Alice',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-1',
      nombre: 'Serie abierta',
      descripcion: 'Descripcion',
      tipo: 'SERIE',
      estado: 'ACTIVO',
      esPublico: true,
      fechaInicio: '2026-03-29T14:00:00.000Z',
      fechaFin: '2026-03-30T14:00:00.000Z',
      creadorId: 'admin-1',
      configuracion: {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([
      {
        _id: 'participant-1',
        usuarioId: 'user-1',
        fechaUnion: '2026-03-29T14:05:00.000Z',
      },
    ])
    mockApiClient.getTournamentRanking.mockResolvedValue([
      {
        _id: 'result-1',
        usuarioId: 'user-1',
        puntaje: 120,
        tiempo: 180,
        fechaRegistro: '2026-03-29T14:20:00.000Z',
      },
    ])

    renderPage('/torneos/torneo-1')

    await waitFor(() => {
      expect(screen.getByText('Serie abierta')).toBeInTheDocument()
    })

    expect(screen.getAllByText('Alice').length).toBeGreaterThan(0)
    expect(screen.queryByText('user-1')).not.toBeInTheDocument()
  })

  it('shows only position, user and time for compact time ranking tournaments', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-1',
      name: 'Alice',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-tiempo',
      nombre: 'Serie historica',
      descripcion: 'Descripcion',
      tipo: 'SERIE',
      estado: 'FINALIZADO',
      esPublico: true,
      fechaInicio: '2026-03-29T14:00:00.000Z',
      fechaFin: '2026-03-30T14:00:00.000Z',
      creadorId: 'admin-1',
      configuracion: {
        serieVersion: 1,
        duracionMaximaMin: 60,
        dificultad: 'Intermedio',
        numeroTableros: 3,
        rankingOrden: 'TIEMPO',
        rankingVista: 'SOLO_NOMBRE_TIEMPO',
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([])
    mockApiClient.getTournamentRanking.mockResolvedValue([
      {
        _id: 'result-1',
        usuarioId: 'user-1',
        usuarioNombre: 'Alice',
        puntaje: 999,
        tiempo: 1500,
        fechaRegistro: '2026-03-29T14:20:00.000Z',
      },
    ])

    renderPage('/torneos/torneo-tiempo')

    await waitFor(() => {
      expect(screen.getByText('Serie historica')).toBeInTheDocument()
    })

    expect(screen.queryByRole('columnheader', { name: 'Puntaje' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Registro' })).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Tiempo' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /1 Alice 25m 00s/i })).toBeInTheDocument()
    expect(screen.queryByText('999')).not.toBeInTheDocument()
  })

  it('uses the invite code from the query string when joining a private tournament', async () => {
    const user = userEvent.setup()
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-2',
      name: 'Bob',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-1',
      nombre: 'Serie privada',
      descripcion: 'Descripcion',
      tipo: 'SERIE',
      estado: 'PROGRAMADO',
      esPublico: false,
      codigoAcceso: 'ABC123',
      fechaInicio: '2026-03-29T14:00:00.000Z',
      fechaFin: '2026-03-30T14:00:00.000Z',
      creadorId: 'admin-1',
      configuracion: {
        duracionMaximaMin: 20,
        dificultad: 'Intermedio',
        numeroTableros: 3,
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([])
    mockApiClient.getTournamentRanking.mockResolvedValue([])
    mockApiClient.joinTournament.mockResolvedValue({ ok: true })

    renderPage('/torneos/torneo-1?codigo=ABC123')

    await waitFor(() => {
      expect(screen.getByText('Serie privada')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Unirme al torneo' }))

    await waitFor(() => {
      expect(mockApiClient.joinTournament).toHaveBeenCalledWith(
        'torneo-1',
        { codigoAcceso: 'ABC123' },
        'token-123',
      )
    })
  })

  it('opens the current PvP bracket match for an enrolled participant', async () => {
    const user = userEvent.setup()
    mockAuth.accessToken = 'token-pvp'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-9',
      name: 'Nina',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-pvp',
      nombre: 'PvP final',
      descripcion: 'Cruces activos',
      tipo: 'PVP',
      estado: 'ACTIVO',
      esPublico: true,
      fechaInicio: '2026-05-06T15:00:00.000Z',
      fechaFin: '2026-05-06T17:00:00.000Z',
      creadorId: 'creator-1',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([
      {
        _id: 'participant-1',
        usuarioId: 'user-9',
        usuarioNombre: 'Nina',
        fechaUnion: '2026-05-06T15:05:00.000Z',
      },
    ])
    mockApiClient.getTournamentRanking.mockResolvedValue([])
    mockApiClient.getTournamentBracket.mockResolvedValue({
      torneoId: 'torneo-pvp',
      bracketMode: 'ELIMINACION_SIMPLE',
      bracketSize: 4,
      rounds: [
        {
          roundNumber: 1,
          title: 'Semifinal',
          matches: [
            {
              matchId: 'bracket-1',
              roundNumber: 1,
              roundTitle: 'Semifinal',
              matchNumber: 1,
              status: 'LISTO',
              playerA: { userId: 'user-9', name: 'Nina' },
              playerB: { userId: 'user-10', name: 'Leo' },
              winner: null,
              nextMatch: null,
              pvpMatchId: null,
            },
          ],
        },
      ],
    })
    mockApiClient.openTournamentPvpMatch.mockResolvedValue({
      matchPath: '/pvp/match-44?torneoId=torneo-pvp&difficultyKey=medio',
    })

    renderPage('/torneos/torneo-pvp')

    await waitFor(() => {
      expect(screen.getByText('PvP final')).toBeInTheDocument()
    })

    expect(screen.getByText('Tu cruce actual')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Abrir cruce PvP' }).length).toBeGreaterThan(0)

    await user.click(screen.getAllByRole('button', { name: 'Abrir cruce PvP' })[0])

    await waitFor(() => {
      expect(mockApiClient.openTournamentPvpMatch).toHaveBeenCalledWith(
        'torneo-pvp',
        'token-pvp',
      )
      expect(mockNavigate).toHaveBeenCalledWith(
        '/pvp/match-44?torneoId=torneo-pvp&difficultyKey=medio',
      )
    })
  })

  it('shows the champion summary when the PvP bracket already has a final winner', async () => {
    mockAuth.accessToken = 'token-pvp'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-9',
      name: 'Nina',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-pvp',
      nombre: 'PvP finalizado',
      descripcion: 'Llave cerrada',
      tipo: 'PVP',
      estado: 'FINALIZADO',
      esPublico: true,
      fechaInicio: '2026-05-06T15:00:00.000Z',
      fechaFin: '2026-05-06T17:00:00.000Z',
      creadorId: 'creator-1',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([])
    mockApiClient.getTournamentRanking.mockResolvedValue([])
    mockApiClient.getTournamentBracket.mockResolvedValue({
      torneoId: 'torneo-pvp',
      bracketMode: 'ELIMINACION_SIMPLE',
      bracketSize: 4,
      rounds: [
        {
          roundNumber: 2,
          title: 'Final',
          matches: [
            {
              matchId: 'final-1',
              roundNumber: 2,
              roundTitle: 'Final',
              matchNumber: 1,
              status: 'FINALIZADO',
              playerA: { userId: 'user-9', name: 'Nina' },
              playerB: { userId: 'user-10', name: 'Leo' },
              winner: { userId: 'user-9', name: 'Nina' },
              nextMatch: null,
              pvpMatchId: 'match-final',
            },
          ],
        },
      ],
    })

    renderPage('/torneos/torneo-pvp')

    await waitFor(() => {
      expect(screen.getByText('PvP finalizado')).toBeInTheDocument()
    })

    expect(screen.getByText('Campeón actual')).toBeInTheDocument()
    expect(screen.getAllByText('Nina').length).toBeGreaterThan(0)
    expect(screen.getByText(/ganó la final/i)).toBeInTheDocument()
  })
  it('renders the final PvP classification with victories and bracket result labels', async () => {
    mockAuth.accessToken = 'token-pvp'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-1',
      name: 'Alice',
    }
    mockApiClient.getTournament.mockResolvedValue({
      _id: 'torneo-pvp',
      nombre: 'PvP finalizado',
      descripcion: 'Llave cerrada',
      tipo: 'PVP',
      estado: 'FINALIZADO',
      esPublico: true,
      fechaInicio: '2026-05-06T15:00:00.000Z',
      fechaFin: '2026-05-06T17:00:00.000Z',
      creadorId: 'creator-1',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 4,
        difficultyKey: 'medio',
      },
    })
    mockApiClient.getTournamentParticipants.mockResolvedValue([])
    mockApiClient.getTournamentRanking.mockResolvedValue([
      {
        _id: 'pvp-ranking-1',
        usuarioId: 'user-1',
        usuarioNombre: 'Alice',
        puntaje: 2,
        victorias: 2,
        puestoFinal: 1,
        resultadoPvp: 'Campeon',
        fechaRegistro: '2026-05-06T17:00:00.000Z',
      },
      {
        _id: 'pvp-ranking-2',
        usuarioId: 'user-4',
        usuarioNombre: 'Diego',
        puntaje: 1,
        victorias: 1,
        puestoFinal: 2,
        resultadoPvp: 'Subcampeon',
        fechaRegistro: '2026-05-06T17:00:00.000Z',
      },
      {
        _id: 'pvp-ranking-3',
        usuarioId: 'user-5',
        usuarioNombre: 'Marta',
        puntaje: 1,
        victorias: 1,
        puestoFinal: 3,
        resultadoPvp: 'Tercer puesto',
        fechaRegistro: '2026-05-06T17:00:00.000Z',
      },
    ])
    mockApiClient.getTournamentBracket.mockResolvedValue({
      torneoId: 'torneo-pvp',
      bracketMode: 'ELIMINACION_SIMPLE',
      bracketSize: 4,
      rounds: [
        {
          roundNumber: 2,
          title: 'Final',
          matches: [
            {
              matchId: 'final-1',
              roundNumber: 2,
              roundTitle: 'Final',
              matchNumber: 1,
              status: 'FINALIZADO',
              playerA: { userId: 'user-1', name: 'Alice' },
              playerB: { userId: 'user-4', name: 'Diego' },
              winner: { userId: 'user-1', name: 'Alice' },
              nextMatch: null,
              pvpMatchId: 'match-final',
            },
          ],
        },
      ],
    })

    renderPage('/torneos/torneo-pvp')

    await waitFor(() => {
      expect(screen.getByText('PvP finalizado')).toBeInTheDocument()
    })

    expect(screen.getByRole('columnheader', { name: 'Victorias' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Resultado' })).toBeInTheDocument()
    expect(screen.getByText('Campeon')).toBeInTheDocument()
    expect(screen.getByText('Subcampeon')).toBeInTheDocument()
    expect(screen.getByText('Tercer puesto')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /1 Alice 2 Campeon/i })).toHaveClass(
      'tournament-ranking-row--gold',
    )
    expect(screen.getByRole('row', { name: /2 Diego 1 Subcampeon/i })).toHaveClass(
      'tournament-ranking-row--silver',
    )
    expect(screen.getByRole('row', { name: /3 Marta 1 Tercer puesto/i })).toHaveClass(
      'tournament-ranking-row--bronze',
    )
  })
})
