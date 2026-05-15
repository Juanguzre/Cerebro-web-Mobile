import { Type } from 'class-transformer';
import { IsIn, IsISO8601, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateGameStatsDto {
  @IsString()
  juegoId!: string;

  @Type(() => Number)
  @IsNumber()
  puntaje!: number;

  @IsString()
  @IsIn(['victoria', 'derrota', 'empate'])
  resultado!: 'victoria' | 'derrota' | 'empate';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  cambioElo?: number;

  @IsOptional()
  @IsISO8601()
  jugadoEn?: string;
}
