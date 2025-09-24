import { ApiProperty } from '@nestjs/swagger';

export class UploadFileDto {
  @ApiProperty({
    type: 'string',
    format: 'binary',
    description: 'File to upload',
  })
  file: any;

  @ApiProperty({
    required: false,
    default: 'true',
    description: 'Whether the file should be public or private',
    enum: ['true', 'false'],
  })
  isPublic?: string;
}