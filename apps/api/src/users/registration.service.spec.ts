import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { KeycloakAdminService } from './keycloak-admin.service';
import { CreateRegistrationDto, PatientNationality, RegistrationProfile } from './registration.dto';
import { RegistrationService } from './registration.service';

const credentials = {
  name: 'Maria Silva',
  email: 'maria@example.com',
  phone: '(81) 99999-9999',
  postalCode: '50000000',
  street: 'Rua das Flores',
  houseNumber: '15',
  password: 'a-secure-password-123',
  confirmPassword: 'a-secure-password-123',
};

const patient = {
  ...credentials,
  profile: RegistrationProfile.PACIENTE,
  nationality: PatientNationality.Brasileira,
  cpf: '529.982.247-25',
  rg: ' AB-12.345/X ',
  birthDate: '2000-01-15',
  cns: '123456789012345',
  bloodType: 'Não sei',
  hasAllergies: 'Não',
  healthConditions: 'Nenhuma',
};

const emergencyContact = {
  emergencyName: 'Joana Silva',
  emergencyPhone: '8188887777',
  emergencyRelationship: 'Irmão/irmã',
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
      ...patient,
      gender: 'Mulher',
      ...emergencyContact,
      emergencyEmail: ' joana@example.com ',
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
    expect(createInput.data.cpf).toBe('52998224725');
    expect(prisma.userProfile.findFirst).toHaveBeenCalledWith({
      where: { OR: [{ email: dto.email }, { cpf: '52998224725' }] },
    });
    expect(createInput.data.patientProfile.create).toMatchObject({
      cns: dto.cns,
      gender: 'Mulher',
      nationality: PatientNationality.Brasileira,
      rg: 'AB-12.345/X',
      ...emergencyContact,
      emergencyEmail: 'joana@example.com',
    });
    expect(createInput.data).not.toHaveProperty('password');
    expect(createInput.data).not.toHaveProperty('confirmPassword');
  });

  it('creates a foreign patient without documents and accepts a complete emergency contact without email', async () => {
    prisma.userProfile.create.mockResolvedValue({
      isActiveLocal: true, roleSnapshot: UserRole.PACIENTE, requestedRole: null,
    });
    await service.create({
      ...patient,
      nationality: PatientNationality.Estrangeira,
      cpf: undefined,
      rg: '   ',
      ...emergencyContact,
    });
    expect(prisma.userProfile.findFirst).toHaveBeenCalledWith({ where: { OR: [{ email: patient.email }] } });
    const { data } = prisma.userProfile.create.mock.calls[0][0];
    expect(data.cpf).toBeNull();
    expect(data.patientProfile.create).toMatchObject({
      nationality: PatientNationality.Estrangeira,
      rg: null,
      ...emergencyContact,
      emergencyEmail: null,
    });
  });

  it.each([
    [{ nationality: undefined }, 'Selecione a nacionalidade.'],
    [{ cpf: undefined }, 'Informe um CPF válido.'],
    [{ rg: '   ' }, 'Informe o RG.'],
    [{ rg: 'X'.repeat(31) }, 'O RG deve ter no máximo 30 caracteres.'],
    [{ nationality: PatientNationality.Estrangeira, cpf: '52998224726' }, 'Informe um CPF válido.'],
    [{ nationality: PatientNationality.Estrangeira, cpf: 'abc' }, 'Informe um CPF válido.'],
    [{ ...emergencyContact, emergencyEmail: 'invalido' }, 'Informe um e-mail válido para o contato.'],
    [{}, 'Preencha nome, telefone e relação do contato de emergência.'],
    [{ emergencyEmail: 'joana@example.com' }, 'Preencha nome, telefone e relação do contato de emergência.'],
    [{ bloodType: undefined }, 'Selecione o tipo sanguíneo.'],
    [{ hasAllergies: undefined }, 'Informe se você tem alergias conhecidas.'],
    [{ hasAllergies: 'Sim', allergies: '   ' }, 'Informe quais são as alergias.'],
    [{ healthConditions: '   ' }, 'Informe suas condições de saúde ou digite “Nenhuma”.'],
  ] satisfies [Partial<CreateRegistrationDto>, string][])('rejects invalid patient data %j', async (changes, message) => {
    await expect(service.create({ ...patient, ...changes })).rejects.toThrow(message);
    expect(prisma.userProfile.findFirst).not.toHaveBeenCalled();
    expect(keycloak.createUser).not.toHaveBeenCalled();
  });

  it('validates patient nationality and emergency email through the API DTO', async () => {
    const pipe = new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true });
    const metadata = { type: 'body', metatype: CreateRegistrationDto } as const;
    await expect(pipe.transform({ ...patient, nationality: undefined }, metadata)).rejects.toBeInstanceOf(BadRequestException);
    await expect(pipe.transform({ ...patient, emergencyEmail: 'invalido' }, metadata)).rejects.toBeInstanceOf(BadRequestException);
    await expect(pipe.transform({ ...patient, rg: 'X'.repeat(31) }, metadata)).rejects.toBeInstanceOf(BadRequestException);
    await expect(pipe.transform({
      ...patient, nationality: PatientNationality.Estrangeira, cpf: undefined, rg: undefined,
    }, metadata)).resolves.toMatchObject({ nationality: PatientNationality.Estrangeira });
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
