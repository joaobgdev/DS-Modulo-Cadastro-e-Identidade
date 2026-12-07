import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/theme-context';
import { LoginPage } from './login-page';

const mockLogin = vi.fn();

vi.mock('../context/auth-context', () => ({
  useAuth: () => ({
    isAuthenticated: false,
    isLoading: false,
    login: mockLogin,
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset();
  });

  it('renders the login form and the shared-realm test account hints', () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.getByText('Clínica Digital UFPE')).toBeInTheDocument();
    expect(screen.getByText('Entrar na Conta')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/clinica.gestor@clindig.local/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Sua senha secreta/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Entrar no Sistema/i })).toBeInTheDocument();
    expect(screen.getByText('clinica.profissional.saude@clindig.local')).toBeInTheDocument();
  });

  it('submits credentials and calls direct login', async () => {
    mockLogin.mockResolvedValueOnce({
      id: 'usr-1',
      name: 'Gestor da Clínica',
      email: 'clinica.gestor@clindig.local',
      role: 'USER',
      roles: ['user', 'CLINICA_GESTOR'],
    });

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/login?returnTo=%2Fprofile']}>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText(/clinica.gestor@clindig.local/i), {
      target: { value: 'clinica.gestor@clindig.local' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Sua senha secreta/i), {
      target: { value: 'ClinDig@2026!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Entrar no Sistema/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        username: 'clinica.gestor@clindig.local',
        password: 'ClinDig@2026!',
      });
    });
  });

  it('displays error feedback when credentials are rejected', async () => {
    mockLogin.mockRejectedValueOnce(new Error('E-mail ou senha incorretos.'));

    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    fireEvent.change(screen.getByPlaceholderText(/clinica.gestor@clindig.local/i), {
      target: { value: 'wronguser' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Sua senha secreta/i), {
      target: { value: 'wrongpass' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Entrar no Sistema/i }));

    await waitFor(() => {
      expect(screen.getByText('E-mail ou senha incorretos.')).toBeInTheDocument();
    });
  });
});
