import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'
import { logout } from './auth/session'

describe('Centavo Dashboard Scaffold', () => {
  beforeEach(() => {
    logout()
    sessionStorage.clear()
  })

  it('renders login screen when there is no active session', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', { name: /centavo/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/correo electrónico/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^contraseña$/i)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /iniciar sesión/i }),
    ).toBeInTheDocument()
  })

  it('shows validation error for invalid credentials', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(screen.getByLabelText(/correo electrónico/i), 'invalido')
    await user.type(screen.getByLabelText(/^contraseña$/i), '123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      /ingresa un correo electrónico válido/i,
    )
  })

  it('logs in and shows the dashboard with an empty transactions list', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'jorge@centavo.app',
    )
    await user.type(screen.getByLabelText(/^contraseña$/i), 'secreta123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /resumen financiero/i }),
      ).toBeInTheDocument()
    })

    expect(
      screen.getByRole('heading', { name: /aún no tienes transacciones/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/0 movimientos registrados/i),
    ).toBeInTheDocument()
  })

  it('logs out and returns to the login screen', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'jorge@centavo.app',
    )
    await user.type(screen.getByLabelText(/^contraseña$/i), 'secreta123')
    await user.click(screen.getByRole('button', { name: /iniciar sesión/i }))

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /cerrar sesión/i }),
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /cerrar sesión/i }))

    expect(
      screen.getByRole('button', { name: /iniciar sesión/i }),
    ).toBeInTheDocument()
  })
})
