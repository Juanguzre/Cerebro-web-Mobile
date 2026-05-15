import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class CreateTitleDto {
  @ApiProperty()
  @IsString()
  nombre!: string;

  @ApiProperty()
  @IsString()
  descripcion!: string;

  @ApiProperty({ example: 'epico' })
  @IsString()
  rareza!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  iconoUrl?: string;
}
