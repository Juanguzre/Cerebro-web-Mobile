import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import TournamentForm from '../src/components/TournamentForm.jsx'

describe('frontend integration tests - tournament form', () => {
  it('validates required visible fields before submitting', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()

    render(<TournamentForm onSubmit={onSubmit} />)

    await user.type(screen.getByLabelText('Nombre'), '   ')
    await user.type(screen.getByLabelText('Descripcion'), 'Torneo de prueba')
    await user.click(screen.getByRole('button', { name: 'Guardar torneo' }))

    expect(await screen.findByText('El torneo necesita un nombre.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits a normalized PvP tournament payload after user interaction', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue()

    render(<TournamentForm onSubmit={onSubmit} submitLabel="Crear torneo" />)

    await user.type(screen.getByLabelText('Nombre'), '  Copa Cerebro  ')
    await user.selectOptions(screen.getByLabelText('Formato'), 'PVP')
    await user.type(screen.getByLabelText('Descripcion'), '  Bracket competitivo de prueba  ')
    await user.clear(screen.getByLabelText('Fecha de inicio'))
    await user.type(screen.getByLabelText('Fecha de inicio'), '2026-06-01T09:00')
    await user.clear(screen.getByLabelText('Fecha de fin'))
    await user.type(screen.getByLabelText('Fecha de fin'), '2026-06-01T11:00')
    await user.selectOptions(screen.getByLabelText('Dificultad PvP'), 'experto')
    await user.selectOptions(screen.getByLabelText('Cupos del bracket'), '8')
    await user.click(screen.getByRole('button', { name: 'Crear torneo' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    expect(onSubmit).toHaveBeenCalledWith({
      nombre: 'Copa Cerebro',
      descripcion: 'Bracket competitivo de prueba',
      esPublico: true,
      tipo: 'PVP',
      fechaInicio: '2026-06-01T09:00',
      fechaFin: '2026-06-01T11:00',
      recurrencia: 'NINGUNA',
      configuracion: {
        bracketMode: 'ELIMINACION_SIMPLE',
        bracketSize: 8,
        difficultyKey: 'experto',
        maxErrores: 4,
      },
    })
  })
})
