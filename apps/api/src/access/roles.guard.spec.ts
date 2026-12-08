import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { REQUIRED_ROLES_KEY } from './access.decorators';
import { RolesGuard } from './roles.guard';

function createContext(user: { role: UserRole; roles: string[] }): ExecutionContext {
  return {
    getHandler: vi.fn(),
    getClass: vi.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ auth: { user } }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  it('authorizes a Keycloak role that is not part of the local UserRole enum', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['CLINICA_GESTOR']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(createContext({
      role: UserRole.USER,
      roles: ['user', 'CLINICA_GESTOR', 'CLINICA_MEDICO_TELESAUDE'],
    }))).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      REQUIRED_ROLES_KEY,
      expect.any(Array),
    );
  });

  it('returns a normal forbidden result when no required role is present', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(['CLINICA_GESTOR']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(createContext({
      role: UserRole.USER,
      roles: ['user', 'NUTES_ANALISTA_ESTOQUE'],
    }))).toThrow(ForbiddenException);
  });

  it('does not authorize from the legacy single role field', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([UserRole.ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(createContext({
      role: UserRole.ADMIN,
      roles: ['user'],
    }))).toThrow(ForbiddenException);
  });
});
