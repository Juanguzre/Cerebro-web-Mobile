import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi } from 'vitest'
import TournamentsPage from './TournamentsPage.jsx'

const { mockNavigate, mockAuth, mockApiClient } = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockAuth: {
    accessToken: null,
    isAuthenticated: false,
    user: null,
  },
  mockApiClient: {
    getTournaments: vi.fn(),
    getPublicTournaments: vi.fn(),
    createTournament: vi.fn(),
    resolveTournamentByAccessCode: vi.fn(),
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

function renderPage() {
  return render(
    <MemoryRouter>
      <TournamentsPage />
    </MemoryRouter>,
  )
}

describe('TournamentsPage', () => {
  beforeEach(() => {
    mockNavigate.mockReset()
    mockAuth.accessToken = null
    mockAuth.isAuthenticated = false
    mockAuth.user = null
    mockApiClient.getTournaments.mockReset()
    mockApiClient.getPublicTournaments.mockReset()
    mockApiClient.createTournament.mockReset()
    mockApiClient.resolveTournamentByAccessCode.mockReset()
  })

  it('shows public tournaments for unauthenticated users', async () => {
    mockApiClient.getPublicTournaments.mockResolvedValue([
      {
        _id: 'public-1',
        nombre: 'Serie publica',
        descripcion: 'Competencia visible',
        tipo: 'SERIE',
        estado: 'PROGRAMADO',
        esPublico: true,
        fechaInicio: '2026-03-30T14:00:00.000Z',
        fechaFin: '2026-03-31T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: {
          duracionMaximaMin: 20,
          dificultad: 'Intermedio',
          numeroTableros: 3,
        },
      },
    ])

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Serie publica')).toBeInTheDocument()
    })

    expect(screen.queryByRole('heading', { name: /acceso restringido/i })).not.toBeInTheDocument()
    expect(mockApiClient.getPublicTournaments).toHaveBeenCalled()
    expect(mockApiClient.getTournaments).not.toHaveBeenCalled()
  })

  it('renders available official tournaments in their own priority section', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-9',
      name: 'Nina',
    }
    mockApiClient.getTournaments.mockResolvedValue([
      {
        _id: 'torneo-oficial',
        nombre: 'Serie oficial semanal',
        descripcion: 'Competencia destacada',
        tipo: 'SERIE',
        estado: 'PROGRAMADO',
        esPublico: true,
        fechaInicio: '2026-03-30T14:00:00.000Z',
        fechaFin: '2026-03-31T14:00:00.000Z',
        creadorId: 'admin-1',
        creadorNombre: 'Admin',
        configuracion: {
          duracionMaximaMin: 20,
          dificultad: 'Intermedio',
          numeroTableros: 3,
          esOficial: true,
        },
      },
      {
        _id: 'torneo-normal',
        nombre: 'Serie abierta',
        descripcion: 'Competencia abierta',
        tipo: 'SERIE',
        estado: 'ACTIVO',
        esPublico: true,
        fechaInicio: '2026-03-29T14:00:00.000Z',
        fechaFin: '2026-03-30T14:00:00.000Z',
        creadorId: 'user-1',
        configuracion: {
          duracionMaximaMin: 15,
          dificultad: 'Iniciado',
          numeroTableros: 2,
        },
      },
    ])

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Torneos oficiales disponibles')).toBeInTheDocument()
    })

    expect(screen.getAllByText('Oficial').length).toBeGreaterThan(0)
    expect(screen.getByText('Serie oficial semanal')).toBeInTheDocument()
    expect(screen.getByText('Serie abierta')).toBeInTheDocument()
  })

  it('moves joined official tournaments to the joined section', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-9',
      name: 'Nina',
    }
    mockApiClient.getTournaments.mockResolvedValue([
      {
        _id: 'oficial-disponible',
        nombre: 'Oficial disponible',
        descripcion: 'Todavia sin inscripcion',
        tipo: 'SERIE',
        estado: 'PROGRAMADO',
        esPublico: true,
        fechaInicio: '2026-03-30T14:00:00.000Z',
        fechaFin: '2026-03-31T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: {
          serieVersion: 2,
          numeroTableros: 6,
          esOficial: true,
        },
      },
      {
        _id: 'oficial-inscrito',
        nombre: 'Oficial inscrito',
        descripcion: 'Ya estoy dentro',
        tipo: 'SERIE',
        estado: 'ACTIVO',
        esPublico: true,
        inscrito: true,
        fechaInicio: '2026-03-29T14:00:00.000Z',
        fechaFin: '2026-03-30T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: {
          serieVersion: 2,
          numeroTableros: 6,
          esOficial: true,
        },
      },
    ])

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Torneos oficiales disponibles')).toBeInTheDocument()
    })

    const officialSection = screen
      .getByRole('heading', { name: 'Torneos oficiales disponibles' })
      .closest('section')
    const joinedSection = screen
      .getByRole('heading', { name: 'Torneos donde estás inscrito' })
      .closest('section')

    expect(within(officialSection).getByText('Oficial disponible')).toBeInTheDocument()
    expect(within(officialSection).queryByText('Oficial inscrito')).not.toBeInTheDocument()
    expect(within(joinedSection).getByText('Oficial inscrito')).toBeInTheDocument()
  })

  it('hides finalized tournaments from the main tournament sections', async () => {
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-9',
      name: 'Nina',
    }
    mockApiClient.getTournaments.mockResolvedValue([
      {
        _id: 'joined-active',
        nombre: 'Inscrito vigente',
        descripcion: 'Sigue disponible',
        tipo: 'SERIE',
        estado: 'ACTIVO',
        esPublico: true,
        inscrito: true,
        fechaInicio: '2026-03-29T14:00:00.000Z',
        fechaFin: '2026-03-30T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      },
      {
        _id: 'joined-finished',
        nombre: 'Inscrito finalizado',
        descripcion: 'Debe ir al historial',
        tipo: 'SERIE',
        estado: 'FINALIZADO',
        esPublico: true,
        inscrito: true,
        fechaInicio: '2026-03-20T14:00:00.000Z',
        fechaFin: '2026-03-21T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      },
      {
        _id: 'other-active',
        nombre: 'Explorar vigente',
        descripcion: 'Aun disponible',
        tipo: 'SERIE',
        estado: 'PROGRAMADO',
        esPublico: true,
        fechaInicio: '2026-04-01T14:00:00.000Z',
        fechaFin: '2026-04-02T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      },
      {
        _id: 'other-finished',
        nombre: 'Explorar finalizado',
        descripcion: 'No debe aparecer en explorar',
        tipo: 'SERIE',
        estado: 'FINALIZADO',
        esPublico: true,
        fechaInicio: '2026-03-18T14:00:00.000Z',
        fechaFin: '2026-03-19T14:00:00.000Z',
        creadorId: 'admin-1',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      },
      {
        _id: 'own-draft',
        nombre: 'Borrador propio',
        descripcion: 'Aun gestionable',
        tipo: 'SERIE',
        estado: 'BORRADOR',
        esPublico: false,
        fechaInicio: '2026-04-05T14:00:00.000Z',
        fechaFin: '2026-04-06T14:00:00.000Z',
        creadorId: 'user-9',
        configuracion: { serieVersion: 2, numeroTableros: 6 },
      },
    ])

    renderPage()

    await waitFor(() => {
      expect(screen.getByText('Inscrito vigente')).toBeInTheDocument()
    })

    const joinedSection = screen
      .getByRole('heading', { name: 'Torneos donde estás inscrito' })
      .closest('section')
    const ownSection = screen.getByRole('heading', { name: 'Torneos propios' }).closest('section')
    const othersSection = screen.getByRole('heading', { name: 'Demás torneos' }).closest('section')

    expect(within(joinedSection).getByText('Inscrito vigente')).toBeInTheDocument()
    expect(within(joinedSection).queryByText('Inscrito finalizado')).not.toBeInTheDocument()
    expect(within(othersSection).getByText('Explorar vigente')).toBeInTheDocument()
    expect(within(othersSection).queryByText('Explorar finalizado')).not.toBeInTheDocument()
    expect(within(ownSection).getByText('Borrador propio')).toBeInTheDocument()
  })

  it('lets authenticated users open a private tournament by access code', async () => {
    const user = userEvent.setup()
    mockAuth.accessToken = 'token-123'
    mockAuth.isAuthenticated = true
    mockAuth.user = {
      sub: 'user-1',
      name: 'Alice',
    }
    mockApiClient.getTournaments.mockResolvedValue([])
    mockApiClient.resolveTournamentByAccessCode.mockResolvedValue({
      _id: 'torneo-privado-1',
    })

    renderPage()

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /entrar con codigo/i })).toBeInTheDocument()
    })

    await user.type(screen.getByLabelText(/codigo de acceso/i), 'abc123')
    await user.click(screen.getByRole('button', { name: /abrir torneo privado/i }))

    await waitFor(() => {
      expect(mockApiClient.resolveTournamentByAccessCode).toHaveBeenCalledWith(
        { codigoAcceso: 'ABC123' },
        'token-123',
      )
    })

    expect(mockNavigate).toHaveBeenCalledWith('/torneos/torneo-privado-1?codigo=ABC123')
  })
})
