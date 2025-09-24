import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Query,
  ParseIntPipe,
  BadRequestException, 
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FilesService } from './files.service';
import { File } from './entities/file.entity';
import { CreateFileDto } from './dto/create-file.dto';
import { UpdateFileDto } from './dto/update-file.dto';
import { UploadFileDto } from './dto/upload-file.dto';
import { ExternalImageDto } from './dto/external-image.dto';
import { SearchImagesDto } from './dto/search-images.dto';
import { GetUser } from '../auth/decorators/get-user.decorator';
import { User } from '../users/entities/user.entity';

@ApiTags('files')
@Controller('files')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

@Post('upload')
@UseInterceptors(FileInterceptor('file'))
@ApiConsumes('multipart/form-data')
@ApiBody({ 
  type: UploadFileDto,
  description: 'Upload a file with metadata'
})
@ApiOperation({ summary: 'Upload a file' })
@ApiResponse({ status: 201, description: 'File uploaded successfully', type: File })
async uploadFile(
  @UploadedFile() file: Express.Multer.File,
  @Body() uploadFileDto: any, 
  @GetUser() user: User,
): Promise<File> {
  
  if (!file) {
    throw new BadRequestException('File is required');
  }
  
  let isPublic = true;
  
  if (uploadFileDto.isPublic !== undefined) {
    isPublic = uploadFileDto.isPublic === 'true' || uploadFileDto.isPublic === true;
  }

  return this.filesService.uploadFile(file, user.id, isPublic);
}

  @Post('upload-external')
  @ApiOperation({ summary: 'Upload image from external URL' })
  @ApiResponse({ status: 201, description: 'Image uploaded successfully', type: File })
  async uploadExternalImage(
    @Body() externalImageDto: ExternalImageDto,
    @GetUser() user: User,
  ): Promise<File> {
    return this.filesService.uploadExternalImage(externalImageDto, user.id);
  }

  @Get('search-images')
  @ApiOperation({ summary: 'Search images on Unsplash' })
  @ApiResponse({ status: 200, description: 'Images found' })
  async searchImages(
    @Query('query') query: string,
    @Query('page', new ParseIntPipe({ optional: true })) page: number = 1,
    @Query('perPage', new ParseIntPipe({ optional: true })) perPage: number = 10
  ): Promise<any> {
    return this.filesService.searchUnsplashImages({ query, page, perPage });
  }

  @Get()
  @ApiOperation({ summary: 'Get all files (admin) or user files' })
  @ApiResponse({ status: 200, description: 'List of files', type: [File] })
  async findAll(@GetUser() user: User): Promise<File[]> {
    return this.filesService.findAll(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get file by id' })
  @ApiResponse({ status: 200, description: 'File found', type: File })
  async findOne(@Param('id', ParseIntPipe) id: number, @GetUser() user: User): Promise<File> {
    return this.filesService.findOne(id, user.id);
  }

  @Get(':id/url')
  @ApiOperation({ summary: 'Get file URL' })
  @ApiResponse({ status: 200, description: 'File URL' })
  async getFileUrl(@Param('id', ParseIntPipe) id: number, @GetUser() user: User): Promise<{ url: string }> {
    const url = await this.filesService.getFileUrl(id, user.id);
    return { url };
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Get file download URL' })
  @ApiResponse({ status: 200, description: 'Download URL' })
  async getDownloadUrl(@Param('id', ParseIntPipe) id: number, @GetUser() user: User): Promise<{ downloadUrl: string }> {
    const downloadUrl = await this.filesService.getDownloadUrl(id, user.id);
    return { downloadUrl };
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update file (rename)' })
  @ApiResponse({ status: 200, description: 'File updated', type: File })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateFileDto: UpdateFileDto,
    @GetUser() user: User,
  ): Promise<File> {
    return this.filesService.update(id, updateFileDto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete file' })
  @ApiResponse({ status: 200, description: 'File deleted' })
  async remove(@Param('id', ParseIntPipe) id: number, @GetUser() user: User): Promise<void> {
    return this.filesService.remove(id, user.id);
  }
}