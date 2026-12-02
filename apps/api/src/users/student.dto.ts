import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { studentPeriods, type StudentPeriod } from './student.constants';

export class StudentProfileResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nome!: string;

  @ApiPropertyOptional({ nullable: true })
  cpf!: string | null;

  @ApiPropertyOptional({ nullable: true })
  nascimento!: string | null;

  @ApiPropertyOptional({ nullable: true })
  telefone!: string | null;

  @ApiProperty()
  email!: string;

  @ApiPropertyOptional({ nullable: true })
  endereco!: string | null;

  @ApiProperty()
  instituicao!: string;

  @ApiProperty()
  curso!: string;

  @ApiProperty()
  matricula!: string;

  @ApiPropertyOptional({ enum: studentPeriods, nullable: true })
  periodo!: StudentPeriod | null;

  @ApiPropertyOptional({ nullable: true })
  supervisorResponsavel!: string | null;

  @ApiPropertyOptional({ nullable: true })
  cargaHorariaSemanal!: string | null;

  @ApiProperty()
  isActive!: boolean;

  @ApiProperty()
  createdAt!: string;
}
