import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateProfileDto {
  @IsOptional()
  @IsString()
  nombre?: string; // opcional, default desde usuario autenticado

  @IsOptional()
  @IsString()
  correo?: string; // opcional, default desde usuario autenticado

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  nivel?: number; // opcional, default 1

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  experiencia?: number; // opcional, default 0

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  rachaActual?: number; // opcional, default 0

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  rachaMaxima?: number; // opcional, default 0

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  salvadoresRacha?: number; // opcional, default 0

  @IsOptional()
  @IsString()
  tituloActivo?: string | null; // opcional

  @IsOptional()
  @IsString()
  marco?: string | null; // opcional
}
