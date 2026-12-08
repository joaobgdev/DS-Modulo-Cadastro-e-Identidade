import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';

describe('StudentController', () => {
  const students = {
    findAll: vi.fn(),
    findById: vi.fn(),
  };
  const controller = new StudentController(students as unknown as StudentService);

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('allows students to query their own profile', async () => {
    students.findById.mockResolvedValue({ id: 'student-id' });

    await expect(controller.findById('student-id', {
      id: 'student-id',
      name: 'Maria Silva',
      email: 'maria@example.com',
      role: UserRole.ESTUDANTE,
      roles: ['user', 'CLINICA_ALUNO_SAUDE'],
    })).resolves.toEqual({ id: 'student-id' });
  });

  it('prevents students from querying another student profile', async () => {
    await expect(controller.findById('other-id', {
      id: 'student-id',
      name: 'Maria Silva',
      email: 'maria@example.com',
      role: UserRole.ESTUDANTE,
      roles: ['user', 'CLINICA_ALUNO_SAUDE'],
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(students.findById).not.toHaveBeenCalled();
  });

  it('allows a user with both student and manager roles to query another profile', async () => {
    students.findById.mockResolvedValue({ id: 'other-id' });

    await expect(controller.findById('other-id', {
      id: 'student-id',
      name: 'Maria Silva',
      email: 'maria@example.com',
      role: UserRole.ESTUDANTE,
      roles: ['user', 'CLINICA_ALUNO_SAUDE', 'CLINICA_GESTOR'],
    })).resolves.toEqual({ id: 'other-id' });
  });
});
