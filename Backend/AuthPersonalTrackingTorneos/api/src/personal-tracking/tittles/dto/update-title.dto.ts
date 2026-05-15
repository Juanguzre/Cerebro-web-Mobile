import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UpdateTitleDto {
  @ApiProperty()
  @IsOptional()
  @IsString()
  id!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  nombre?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  descripcion?: string;

  @ApiProperty({ example: 'epico' })
  @IsOptional()
  @IsString()
  rareza?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  iconoUrl?: string | null;
}
