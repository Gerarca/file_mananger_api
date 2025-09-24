import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsUrl, IsBoolean, IsOptional } from 'class-validator';

export class ExternalImageDto {
  @ApiProperty()
  @IsNotEmpty()
  @IsUrl()
  imageUrl: string;

  @ApiProperty()
  @IsNotEmpty()
  filename: string;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}