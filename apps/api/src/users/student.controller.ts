import { Controller, ForbiddenException, Get, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../access/access.decorators';
import type { SafeUserProfile } from '../auth/auth.types';
import { ProblemDetailsDto } from '../common/dto/problem-details.dto';
import { StudentProfileResponseDto } from './student.dto';
import { StudentService } from './student.service';

@ApiTags('students')
@ApiCookieAuth('appstart_session')
@Controller('users/students')
export class StudentController {
  constructor(private readonly students: StudentService) {}

  @Get()
  @Roles('CLINICA_GESTOR')
  @ApiOperation({ summary: 'Listar estudantes e estagiários' })
  @ApiResponse({ status: 200, type: [StudentProfileResponseDto] })
  @ApiResponse({ status: 401, type: ProblemDetailsDto })
  @ApiResponse({ status: 403, type: ProblemDetailsDto })
  findAll(): Promise<StudentProfileResponseDto[]> {
    return this.students.findAll();
  }

  @Get(':id')
  @Roles('CLINICA_GESTOR', 'CLINICA_ALUNO_SAUDE')
  @ApiOperation({ summary: 'Consultar cadastro de estudante ou estagiário' })
  @ApiResponse({ status: 200, type: StudentProfileResponseDto })
  @ApiResponse({ status: 401, type: ProblemDetailsDto })
  @ApiResponse({ status: 403, type: ProblemDetailsDto })
  @ApiResponse({ status: 404, type: ProblemDetailsDto })
  async findById(
    @Param('id') id: string,
    @CurrentUser() currentUser: SafeUserProfile,
  ): Promise<StudentProfileResponseDto> {
    if (
      !currentUser.roles.includes('CLINICA_GESTOR')
      && currentUser.roles.includes('CLINICA_ALUNO_SAUDE')
      && currentUser.id !== id
    ) {
      throw new ForbiddenException('Estudantes só podem consultar o próprio cadastro.');
    }
    return this.students.findById(id);
  }
}
