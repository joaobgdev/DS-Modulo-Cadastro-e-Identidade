import { UserRole } from '@prisma/client';

export const ROLE_TO_KEYCLOAK: Record<UserRole, string> = {
  [UserRole.ADMIN]: 'user',
  [UserRole.USER]: 'user',
  [UserRole.CLINICA]: 'user',
  [UserRole.PACIENTE]: 'user',
  [UserRole.ADMINISTRATIVO]: 'CLINICA_ESTAGIARIO_ADM',
  [UserRole.SAUDE]: 'CLINICA_PROFISSIONAL_SAUDE',
  [UserRole.ESTUDANTE]: 'CLINICA_ALUNO_SAUDE',
};

const roleFromKeycloak = new Map<string, UserRole>();

for (const [applicationRole, keycloakRole] of Object.entries(ROLE_TO_KEYCLOAK) as [UserRole, string][]) {
  if (applicationRole !== UserRole.USER && keycloakRole !== 'user') {
    roleFromKeycloak.set(keycloakRole.toLowerCase(), applicationRole);
  }
}

roleFromKeycloak.set('admin', UserRole.ADMIN);

export function roleFromKeycloakRoles(roles: string[]): UserRole {
  const roleSet = new Set(roles.map((role) => role.toLowerCase()));
  for (const [keycloakRole, applicationRole] of roleFromKeycloak) {
    if (roleSet.has(keycloakRole)) return applicationRole;
  }
  return UserRole.USER;
}
