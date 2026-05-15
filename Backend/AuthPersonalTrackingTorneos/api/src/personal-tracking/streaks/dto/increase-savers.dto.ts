import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsString } from 'class-validator';

export class IncreaseSaversDto {
  @ApiProperty()
  @IsString()
  usuarioId!: string;

  @ApiProperty()
  @Type(() => Number)
  @IsNumber()
  cantidad!: number;
}
