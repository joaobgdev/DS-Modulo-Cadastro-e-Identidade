import { BadRequestException } from '@nestjs/common';
import { BrazilianState, PatientCareType, UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { KeycloakAdminService } from './keycloak-admin.service';
import { CreateRegistrationDto, RegistrationProfile } from './registration.dto';
import { RegistrationService } from './registration.service';

const credentials = {
  name: 'Maria Silva',
  email: 'maria@example.com',
  phone: '(81) 99999-9999',
  postalCode: '50000000',
  city: 'Recife',
  state: BrazilianState.PE,
  street: 'Rua das Flores',
  houseNumber: '15',
  password: 'a-secure-password-123',
  confirmPassword: 'a-secure-password-123',
};

describe('RegistrationService', () => {
  const prisma = {
    userProfile: { findFirst: vi.fn(), create: vi.fn() },
    patientProfile: { findUnique: vi.fn() },
    clinicProfile: { findFirst: vi.fn() },
    administrativeProfile: { findUnique: vi.fn() },
  };
  const keycloak = { createUser: vi.fn(), deleteUser: vi.fn() };
  const service = new RegistrationService(
    prisma as unknown as PrismaService,
    keycloak as unknown as KeycloakAdminService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('creates an active patient account and persists patient data without storing credentials', async () => {
    const dto: CreateRegistrationDto = {
      ...credentials,
      profile: RegistrationProfile.PACIENTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      cns: '123456789012345',
      gender: 'Mulher',
    };
    prisma.userProfile.findFirst.mockResolvedValue(null);
    prisma.patientProfile.findUnique.mockResolvedValue(null);
    keycloak.createUser.mockResolvedValue('kc-patient-id');
    prisma.userProfile.create.mockResolvedValue({
      isActiveLocal: true,
      roleSnapshot: UserRole.PACIENTE,
      requestedRole: null,
    });

    await expect(service.create(dto)).resolves.toEqual({
      isActive: true,
      role: UserRole.PACIENTE,
      requestedRole: null,
    });
    expect(keycloak.createUser).toHaveBeenCalledWith(expect.objectContaining({
      role: UserRole.PACIENTE,
      enabled: true,
      password: dto.password,
    }));
    const createInput = prisma.userProfile.create.mock.calls[0][0];
    expect(createInput.data.patientProfile.create).toMatchObject({
      cns: dto.cns,
      gender: 'Mulher',
    });
    expect(createInput.data).toMatchObject({ city: 'Recife', state: BrazilianState.PE });
    expect(createInput.data).not.toHaveProperty('password');
    expect(createInput.data).not.toHaveProperty('confirmPassword');
  });

  it('creates a patient without CNS and persists optional identity, care and emergency details', async () => {
    const dto: CreateRegistrationDto = {
      ...credentials,
      profile: RegistrationProfile.PACIENTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      rg: '123456789',
      nationality: 'Brasileira',
      patientCareType: PatientCareType.CONVENIO,
      healthPlanName: 'Plano Saúde',
      healthPlanNumber: 'PL-123',
      healthPlanExpiry: '2027-12-31',
      healthPlanCoverage: 'Consultas e exames',
      referredBy: 'UBS Centro',
      emergencyName: 'Joana Silva',
      emergencyPhone: '81988887777',
      emergencyRelationship: 'Mãe',
      emergencyEmail: 'JOANA@EXAMPLE.COM',
    };
    prisma.userProfile.findFirst.mockResolvedValue(null);
    keycloak.createUser.mockResolvedValue('kc-patient-id');
    prisma.userProfile.create.mockResolvedValue({
      isActiveLocal: true,
      roleSnapshot: UserRole.PACIENTE,
      requestedRole: null,
    });

    await expect(service.create(dto)).resolves.toEqual({
      isActive: true,
      role: UserRole.PACIENTE,
      requestedRole: null,
    });

    expect(prisma.patientProfile.findUnique).not.toHaveBeenCalled();
    const createInput = prisma.userProfile.create.mock.calls[0][0];
    expect(createInput.data.patientProfile.create).toMatchObject({
      cns: null,
      rg: '123456789',
      nationality: 'Brasileira',
      careType: PatientCareType.CONVENIO,
      healthPlanName: 'Plano Saúde',
      healthPlanNumber: 'PL-123',
      healthPlanExpiry: new Date('2027-12-31T00:00:00.000Z'),
      healthPlanCoverage: 'Consultas e exames',
      referredBy: 'UBS Centro',
      emergencyEmail: 'joana@example.com',
    });
  });

  it('rejects a malformed CNS only when a value is provided', async () => {
    await expect(service.create({
      ...credentials,
      profile: RegistrationProfile.PACIENTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      cns: '123',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
    expect(prisma.userProfile.findFirst).not.toHaveBeenCalled();
  });

  it('creates professional accounts disabled with only the default role until approval', async () => {
    const dto: CreateRegistrationDto = {
      ...credentials,
      profile: RegistrationProfile.SAUDE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      healthCouncil: 'COREN',
      healthCouncilRegistration: '123456-PE',
      healthSpecialties: 'Enfermagem',
    };
    prisma.userProfile.findFirst.mockResolvedValue(null);
    keycloak.createUser.mockResolvedValue('kc-health-id');
    prisma.userProfile.create.mockResolvedValue({
      isActiveLocal: false,
      roleSnapshot: UserRole.USER,
      requestedRole: UserRole.SAUDE,
    });

    await expect(service.create(dto)).resolves.toEqual({
      isActive: false,
      role: UserRole.USER,
      requestedRole: UserRole.SAUDE,
    });
    expect(keycloak.createUser).toHaveBeenCalledWith(expect.objectContaining({
      role: UserRole.USER,
      enabled: false,
      password: dto.password,
    }));
    expect(prisma.userProfile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        isActiveLocal: false,
        roleSnapshot: UserRole.USER,
        requestedRole: UserRole.SAUDE,
        healthProfessionalProfile: {
          create: {
            professionalCouncil: 'COREN',
            councilRegistration: '123456-PE',
            specialties: 'Enfermagem',
          },
        },
      }),
    }));
  });

  it('persists required student details and the optional weekly workload', async () => {
    const dto: CreateRegistrationDto = {
      ...credentials,
      profile: RegistrationProfile.ESTUDANTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      studentInstitution: 'UFPE',
      studentCourse: 'Enfermagem',
      studentRegistration: '20260001',
      studentPeriod: '3º',
      studentSupervisor: 'Dra. Ana Souza',
      studentWeeklyHours: '20h',
    };
    prisma.userProfile.findFirst.mockResolvedValue(null);
    keycloak.createUser.mockResolvedValue('kc-student-id');
    prisma.userProfile.create.mockResolvedValue({
      isActiveLocal: false,
      roleSnapshot: UserRole.USER,
      requestedRole: UserRole.ESTUDANTE,
    });

    await expect(service.create(dto)).resolves.toEqual({
      isActive: false,
      role: UserRole.USER,
      requestedRole: UserRole.ESTUDANTE,
    });
    expect(prisma.userProfile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        studentProfile: {
          create: {
            institution: 'UFPE',
            course: 'Enfermagem',
            academicRegistration: '20260001',
            period: '3º',
            supervisor: 'Dra. Ana Souza',
            weeklyHours: '20h',
          },
        },
      }),
    }));
  });

  it.each([
    [undefined, 'Dra. Ana Souza'],
    ['11º' as CreateRegistrationDto['studentPeriod'], 'Dra. Ana Souza'],
    ['3º', ' '],
  ] as const)('rejects student registration with missing or invalid required academic details', async (studentPeriod, studentSupervisor) => {
    await expect(service.create({
      ...credentials,
      profile: RegistrationProfile.ESTUDANTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      studentInstitution: 'UFPE',
      studentCourse: 'Enfermagem',
      studentRegistration: '20260001',
      studentSupervisor,
      ...(studentPeriod !== undefined ? { studentPeriod } : {}),
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
    expect(prisma.userProfile.findFirst).not.toHaveBeenCalled();
  });

  it('rejects mismatched passwords before provisioning an identity', async () => {
    await expect(service.create({
      ...credentials,
      profile: RegistrationProfile.PACIENTE,
      cpf: '52998224725',
      birthDate: '2000-01-15',
      cns: '123456789012345',
      confirmPassword: 'different-password',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(keycloak.createUser).not.toHaveBeenCalled();
    expect(prisma.userProfile.findFirst).not.toHaveBeenCalled();
  });
});
