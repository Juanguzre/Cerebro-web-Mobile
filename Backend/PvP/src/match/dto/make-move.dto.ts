import { IsArray, IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MakeMoveDto {
  @ApiProperty({ example: 2, description: 'Fila (0-8)' })
  @IsInt()
  @Min(0)
  @Max(8)
  row: number;

  @ApiProperty({ example: 5, description: 'Columna (0-8)' })
  @IsInt()
  @Min(0)
  @Max(8)
  col: number;

  @ApiProperty({ example: 7, description: 'Valor (1-9)' })
  @IsInt()
  @Min(1)
  @Max(9)
  value: number;

  @ApiProperty({ example: true, description: 'Resultado de validacion calculado por el cliente' })
  @IsBoolean()
  esCorrecta: boolean;

  @ApiProperty({
    required: false,
    type: [Number],
    example: [1, 2, 3, 4, 5, 6],
    description: 'Secuencia de intentos rapidos sobre la misma celda; el valor final debe coincidir con "value".',
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(9, { each: true })
  attemptValues?: number[];
}
