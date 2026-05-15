import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class AdvanceSerieBoardDto {
  @ApiProperty({
    example: 'SKIP',
    description:
      'Accion a ejecutar sobre el reto actual: COMPLETE, START_NEXT, SKIP, TIMEOUT, PAUSE o RESUME.',
  })
  @IsIn(['COMPLETE', 'START_NEXT', 'SKIP', 'TIMEOUT', 'PAUSE', 'RESUME'])
  action!: string;

  @ApiProperty({
    example: [
      [5, 3, 4, 6, 7, 8, 9, 1, 2],
      [6, 7, 2, 1, 9, 5, 3, 4, 8],
    ],
    description:
      'Tablero del reto actual cuando se va a marcar como completado.',
    type: [Array],
    required: false,
  })
  @IsOptional()
  @IsArray()
  board?: unknown[][];

  @ApiProperty({
    example: [
      [[], [1, 4], []],
      [[2], [], [5, 9]],
    ],
    description:
      'Notas del reto actual cuando se pausa para restaurar el estado del tablero.',
    type: [Array],
    required: false,
  })
  @IsOptional()
  @IsArray()
  notes?: unknown[][][];

  @ApiProperty({
    example: 2,
    required: false,
    description: 'Errores acumulados en el reto actual.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  errorCount?: number;

  @ApiProperty({
    example: 0,
    required: false,
    description: 'Pistas usadas en el reto actual. Debe ser 0.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  hintsUsed?: number;
}
