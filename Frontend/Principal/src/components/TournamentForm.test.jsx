import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import TournamentForm from './TournamentForm.jsx'

describe('TournamentForm', () => {
  it('preserves hidden config extras such as esOficial when editing', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(
      <TournamentForm
        mode="edit"
        submitLabel="Guardar cambios"
        onSubmit={onSubmit}
        initialTournament={{
          nombre: 'Serie oficial',
          descripcion: 'Torneo destacado',
          esPublico: true,
          tipo: 'SERIE',
          fechaInicio: '2026-03-28T14:00:00.000Z',
          fechaFin: '2026-03-29T14:00:00.000Z',
          recurrencia: 'NINGUNA',
          configuracion: {
            serieVersion: 2,
            numeroTableros: 1,
            dificultad: 'Intermedio',
            esOficial: true,
          },
        }}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        configuracion: expect.objectContaining({
          serieVersion: 2,
          dificultad: 'Intermedio',
          numeroTableros: 1,
          esOficial: true,
        }),
      }),
    )
  })

  it('builds the new ascending serie config without max duration when choosing 6 boards', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)

    render(<TournamentForm submitLabel="Crear torneo" onSubmit={onSubmit} />)

    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Serie ascendente')
    await user.type(screen.getByRole('textbox', { name: 'Descripcion' }), 'Serie nueva')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Serie de tableros' }), '6')
    await user.click(screen.getByRole('button', { name: 'Crear torneo' }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: 'SERIE',
        configuracion: expect.objectContaining({
          serieVersion: 2,
          numeroTableros: 6,
        }),
      }),
    )
    expect(onSubmit.mock.calls[0][0].configuracion).not.toHaveProperty('duracionMaximaMin')
    expect(onSubmit.mock.calls[0][0].configuracion).not.toHaveProperty('dificultad')
  })
})
