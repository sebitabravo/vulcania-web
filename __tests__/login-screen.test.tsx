/**
 * Tests básicos para LoginScreen de Vulcania
 *
 * @vitest-environment jsdom
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginScreen from '../components/login-screen'
import { AlertProvider } from '../contexts/alert-context'

vi.mock('@/components/interactive-map', () => ({
  default: ({publicView}: {publicView: boolean}) => publicView ? <section aria-label="Mapa público" /> : null
}))

const mockLogin = vi.fn()
const mockVerifyOtp = vi.fn()
const mockClearPendingOtp = vi.fn()

function renderLogin() {
  return render(
    <AlertProvider>
      <LoginScreen />
    </AlertProvider>
  )
}

vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({
    login: mockLogin,
    verifyOtp: mockVerifyOtp,
    pendingPhone: null,
    authError: '',
    clearPendingOtp: mockClearPendingOtp,
    logout: vi.fn(),
    usuario: null,
    loading: false,
  }),
}))

vi.mock('@/lib/app-config', () => ({
  APP_CONFIG: {
    demoMode: true,
    demoPhone: '+56 9 1234 5678',
    defaultVolcanoName: 'Villarrica',
  },
}))

describe('LoginScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('conserva el mapa público y espera la sesión antes de permitir el ingreso', async () => {
    const view = render(<AlertProvider><LoginScreen restoringSession /></AlertProvider>)
    const map = screen.getByRole('region', { name: 'Mapa público' })
    expect(screen.getByText('Cargando Vulcania')).toBeInTheDocument()
    expect((await screen.findAllByText(/Alerta Verde/i)).length).toBeGreaterThan(0)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(view.container.querySelector('form')).toBeNull()

    view.rerender(<AlertProvider><LoginScreen restoringSession={false} /></AlertProvider>)
    expect(screen.getByRole('region', { name: 'Mapa público' })).toBe(map)
    expect(screen.queryByText('Cargando Vulcania')).not.toBeInTheDocument()
    expect(view.container.querySelector('form')).toBeInTheDocument()
  })

  it('renderiza cabecera principal', async () => {
    renderLogin()
    expect(screen.getByText('Vulcania', { selector: 'p' })).toBeInTheDocument()
    expect((await screen.findAllByText(/Alerta Verde/i)).length).toBeGreaterThan(0)
    expect(screen.getByText(/demostración local/i)).toBeInTheDocument()
  })

  it('renderiza input de teléfono y botones', () => {
    renderLogin()
    expect(screen.getByPlaceholderText('+56 9 1234 5678')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Entrar al monitor demo/i })).toBeInTheDocument()
    expect(screen.getByText(/ocho dígitos después del 9/)).toBeInTheDocument()
    expect(screen.getByRole('region', {name: 'Mapa público'})).toBeInTheDocument()
  })

  it('mantiene atributos de accesibilidad del input', () => {
    renderLogin()
    const phoneInput = screen.getByPlaceholderText('+56 9 1234 5678')
    expect(phoneInput).toHaveAttribute('required')
    expect(phoneInput).toHaveAttribute('autoComplete', 'tel')
  })

  it('permite escribir y formatear teléfono', async () => {
    const user = userEvent.setup()
    renderLogin()

    const phoneInput = screen.getByPlaceholderText('+56 9 1234 5678')
    await user.type(phoneInput, '12345678')

    expect(String((phoneInput as HTMLInputElement).value)).toContain('+56 9')
  })

  it('envía el teléfono al iniciar sesión', async () => {
    mockLogin.mockResolvedValue(true)
    const user = userEvent.setup()
    renderLogin()

    await user.type(screen.getByPlaceholderText('+56 9 1234 5678'), '12345678')
    await user.click(screen.getByRole('button', { name: /Entrar al monitor demo/i }))

    expect(mockLogin).toHaveBeenCalledWith(expect.stringContaining('+56 9'))
  })
})
