import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StudentProfileResponseDto } from './student.dto';

@Injectable()
export class StudentService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<StudentProfileResponseDto[]> {
    const profiles = await this.prisma.userProfile.findMany({
      where: {
        OR: [
          { roleSnapshot: UserRole.ESTUDANTE },
          { requestedRole: UserRole.ESTUDANTE },
        ],
        studentProfile: { isNot: null },
      },
      include: { studentProfile: true },
      orderBy: { createdAt: 'desc' },
    });

    return profiles.map(profile => this.toResponse(profile));
  }

  async findById(id: string): Promise<StudentProfileResponseDto> {
    const profile = await this.prisma.userProfile.findFirst({
      where: {
        id,
        OR: [
          { roleSnapshot: UserRole.ESTUDANTE },
          { requestedRole: UserRole.ESTUDANTE },
        ],
        studentProfile: { isNot: null },
      },
      include: { studentProfile: true },
    });

    if (!profile) throw new NotFoundException('Estudante/estagiário não encontrado.');
    return this.toResponse(profile);
  }

  private toResponse(
    user: Prisma.UserProfileGetPayload<{ include: { studentProfile: true } }>,
  ): StudentProfileResponseDto {
    const student = user.studentProfile!;
    return {
      id: user.id,
      nome: user.name,
      cpf: user.cpf,
      nascimento: user.birthDate?.toISOString().slice(0, 10) ?? null,
      telefone: user.phone,
      email: user.email,
      endereco: user.address,
      instituicao: student.institution,
      curso: student.course,
      matricula: student.academicRegistration,
      periodo: student.period as StudentProfileResponseDto['periodo'],
      supervisorResponsavel: student.supervisor,
      cargaHorariaSemanal: student.weeklyHours,
      isActive: user.isActiveLocal,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
