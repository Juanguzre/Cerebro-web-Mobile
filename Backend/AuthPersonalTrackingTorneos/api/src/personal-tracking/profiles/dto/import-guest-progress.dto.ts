import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

class GuestProfileImportDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  nivel!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  experiencia!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  rachaActual!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  rachaMaxima!: number;
}

class GuestSudokuStatsImportDto {
  @IsString()
  juegoId!: string;

  @Type(() => Number)
  @IsInt()
  elo!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  partidasJugadas!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  victorias!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  derrotas!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  empates!: number;
}

class GuestBestTimeImportDto {
  @IsString()
  dificultad!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  tiempo!: number;

  @IsOptional()
  @IsString()
  jugadoEn?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  puntaje?: number;

  @IsOptional()
  @IsString()
  resultado?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  cambioElo?: number;

  @IsOptional()
  @IsString()
  seedId?: string;

  @IsOptional()
  seed?: string | number | null;
}

export class ImportGuestProgressDto {
  @ValidateNested()
  @Type(() => GuestProfileImportDto)
  profile!: GuestProfileImportDto;

  @ValidateNested()
  @Type(() => GuestSudokuStatsImportDto)
  sudokuStats!: GuestSudokuStatsImportDto;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GuestBestTimeImportDto)
  bestTimes!: GuestBestTimeImportDto[];

  @IsArray()
  @IsString({ each: true })
  achievementIds!: string[];
}
