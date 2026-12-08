import { UserRole } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthConfig } from '../config/auth.config';
import { KeycloakAdminService } from './keycloak-admin.service';

const config: AuthConfig = {
  nodeEnv: 'test',
  apiPort: 3000,
  apiBaseUrl: 'http://localhost:3000',
  webBaseUrl: 'http://localhost:5173',
  keycloakBaseUrl: 'http://localhost:8080',
  realm: 'clinicadigital',
  issuer: 'http://localhost:8080/realms/clinicadigital',
  clientId: 'clinicadigital-shell',
  clientSecret: 'client-secret',
  adminClientId: 'clinicadigital-shell-admin',
  adminClientSecret: 'admin-secret',
  callbackUrl: 'http://localhost:3000/api/v1/auth/callback',
  sessionCookieName: 'appstart_session',
  correlationCookieName: 'appstart_session_oidc',
  sessionTtlMs: 86_400_000,
  correlationTtlMs: 300_000,
  cleanupIntervalMs: 3_600_000,
  secureCookies: false,
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

describe('KeycloakAdminService', () => {
  const fetchMock = vi.fn<typeof fetch>();
  let service: KeycloakAdminService;

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    service = new KeycloakAdminService(config);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('splits a full name across Keycloak required name fields', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ access_token: 'admin-token', expires_in: 300 }))
      .mockResolvedValueOnce(new Response(null, {
        status: 201,
        headers: { location: 'http://localhost:8080/admin/realms/clinicadigital/users/kc-user-id' },
      }))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: 'user-role-id', name: 'user' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await service.createUser({
      name: 'Maria Silva Santos',
      email: 'maria@example.com',
      role: UserRole.PACIENTE,
      password: 'a-secure-password-123',
    });

    const userPayload = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(userPayload).toMatchObject({
      firstName: 'Maria',
      lastName: 'Silva Santos',
    });
    expect(JSON.parse(String(fetchMock.mock.calls[4]?.[1]?.body))).toEqual([
      { id: 'user-role-id', name: 'user' },
    ]);
  });

  it('keeps the required last name populated for a one-word name', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ access_token: 'admin-token', expires_in: 300 }))
      .mockResolvedValueOnce(new Response(null, {
        status: 201,
        headers: { location: 'http://localhost:8080/admin/realms/appstart/users/kc-user-id' },
      }))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: 'user-role-id', name: 'user' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await service.createUser({
      name: 'Ana',
      email: 'ana@example.com',
      role: UserRole.PACIENTE,
      password: 'a-secure-password-123',
    });

    const userPayload = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(userPayload).toMatchObject({
      firstName: 'Ana',
      lastName: 'Ana',
    });
  });

  it('assigns the base user role alongside the new health-professional role', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ access_token: 'admin-token', expires_in: 300 }))
      .mockResolvedValueOnce(new Response(null, {
        status: 201,
        headers: { location: 'http://localhost:8080/admin/realms/appstart/users/kc-user-id' },
      }))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ id: 'user-role-id', name: 'user' }))
      .mockResolvedValueOnce(jsonResponse({
        id: 'health-role-id',
        name: 'CLINICA_PROFISSIONAL_SAUDE',
      }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await service.createUser({
      name: 'Maria Silva',
      email: 'maria@example.com',
      role: UserRole.SAUDE,
      password: 'a-secure-password-123',
    });

    expect(JSON.parse(String(fetchMock.mock.calls[5]?.[1]?.body))).toEqual([
      { id: 'user-role-id', name: 'user' },
      { id: 'health-role-id', name: 'CLINICA_PROFISSIONAL_SAUDE' },
    ]);
  });

  it('preserves both name fields when updating a Keycloak user', async () => {
    const existingUser = {
      id: 'kc-user-id',
      username: 'maria@example.com',
      email: 'maria@example.com',
      firstName: 'Maria',
      lastName: 'Silva',
      enabled: true,
      emailVerified: false,
      requiredActions: [],
    };
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ access_token: 'admin-token', expires_in: 300 }))
      .mockResolvedValueOnce(jsonResponse(existingUser))
      .mockResolvedValueOnce(jsonResponse([{ id: 'user-role-id', name: 'user' }]))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    await service.updateUser('kc-user-id', { name: 'Maria Clara da Silva' });

    const userPayload = JSON.parse(String(fetchMock.mock.calls[3]?.[1]?.body));
    expect(userPayload).toMatchObject({
      firstName: 'Maria',
      lastName: 'Clara da Silva',
    });
  });
});
