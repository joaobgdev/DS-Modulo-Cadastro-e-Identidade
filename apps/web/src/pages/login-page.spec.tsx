import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    vi.stubEnv('DEV', true);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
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
    expect(screen.getByPlaceholderText('nome@exemplo.com')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Sua senha secreta/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Entrar no Sistema/i })).toBeInTheDocument();
    expect(screen.getByText('clinica.profissional.saude@clindig.local')).toBeInTheDocument();
    expect(screen.queryByText('ClinDig@2026!')).not.toBeInTheDocument();
  });

  it('fills only the username for a development test account', async () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Gestor da clínica/ }));
    });

    expect(screen.getByPlaceholderText('nome@exemplo.com')).toHaveValue('clinica.gestor@clindig.local');
    expect(screen.getByPlaceholderText('Sua senha secreta')).toHaveValue('');
  });

  it('hides test accounts outside development', () => {
    vi.stubEnv('DEV', false);

    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(screen.queryByText('Contas de teste disponíveis somente no ambiente de desenvolvimento:')).not.toBeInTheDocument();
    expect(screen.queryByText('clinica.profissional.saude@clindig.local')).not.toBeInTheDocument();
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

    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), {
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

    fireEvent.change(screen.getByPlaceholderText('nome@exemplo.com'), {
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
