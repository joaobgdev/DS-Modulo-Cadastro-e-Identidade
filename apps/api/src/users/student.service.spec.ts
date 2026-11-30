import { NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { StudentService } from './student.service';

describe('StudentService', () => {
  const prisma = {
    userProfile: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
  };
  const service = new StudentService(prisma as unknown as PrismaService);
  const profile = {
    id: 'student-id',
    name: 'Maria Silva',
    cpf: '52998224725',
    birthDate: new Date('2000-01-15T00:00:00.000Z'),
    phone: '(81) 99999-9999',
    email: 'maria@example.com',
    address: 'Rua das Flores, 10',
    isActiveLocal: true,
    createdAt: new Date('2026-11-30T00:00:00.000Z'),
    studentProfile: {
      institution: 'UFPE',
      course: 'Enfermagem',
      academicRegistration: '20260001',
      period: '3º',
      supervisor: 'Dra. Ana Souza',
      weeklyHours: '20h',
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lists approved student profiles with their academic details', async () => {
    prisma.userProfile.findMany.mockResolvedValue([profile]);

    await expect(service.findAll()).resolves.toMatchObject([{
      id: 'student-id',
      nome: 'Maria Silva',
      instituicao: 'UFPE',
      curso: 'Enfermagem',
      matricula: '20260001',
      periodo: '3º',
      supervisorResponsavel: 'Dra. Ana Souza',
      cargaHorariaSemanal: '20h',
    }]);
    expect(prisma.userProfile.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        OR: [
          { roleSnapshot: UserRole.ESTUDANTE },
          { requestedRole: UserRole.ESTUDANTE },
        ],
        studentProfile: { isNot: null },
      },
      include: { studentProfile: true },
    }));
  });

  it('returns a student by id and rejects ids that are not student profiles', async () => {
    prisma.userProfile.findFirst.mockResolvedValue(profile);
    await expect(service.findById('student-id')).resolves.toMatchObject({
      id: 'student-id',
      periodo: '3º',
      supervisorResponsavel: 'Dra. Ana Souza',
    });

    prisma.userProfile.findFirst.mockResolvedValue(null);
    await expect(service.findById('other-id')).rejects.toBeInstanceOf(NotFoundException);
  });
});
