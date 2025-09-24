import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { File } from './entities/file.entity';
import { S3Service } from './s3.service';
import { UnsplashService } from './unsplash.service';
import { CreateFileDto } from './dto/create-file.dto';
import { UpdateFileDto } from './dto/update-file.dto';
import { ExternalImageDto } from './dto/external-image.dto';
import { SearchImagesDto } from './dto/search-images.dto';

@Injectable()
export class FilesService {
  constructor(
    @InjectRepository(File)
    private filesRepository: Repository<File>,
    private s3Service: S3Service,
    private unsplashService: UnsplashService,
  ) {}

  async create(createFileDto: CreateFileDto): Promise<File> {
    const file = this.filesRepository.create({
      ...createFileDto,
      user: { id: createFileDto.userId }
    });
    
    return this.filesRepository.save(file);
  }

  async findAll(userId?: number): Promise<File[]> {
    const where = userId ? { userId } : {};
    return this.filesRepository.find({
      where,
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number, userId?: number): Promise<File> { 
    const where = userId ? { id, userId } : { id };
    const file = await this.filesRepository.findOne({
      where,
      relations: ['user'],
    });

    if (!file) {
      throw new NotFoundException('File not found');
    }

    return file;
  }

  async findByUser(userId: number): Promise<File[]> {
    return this.filesRepository.find({
      where: { userId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  async update(id: number, updateFileDto: UpdateFileDto, userId?: number): Promise<File> {
    const file = await this.findOne(id, userId);
    
    let newKey = file.key;
    let newUrl = file.url;
    let newFilename = file.filename;

    if (updateFileDto.filename && updateFileDto.filename !== file.filename) {
      const fileExtension = file.filename.split('.').pop();
      const hasExtension = file.filename.includes('.');

      newFilename = updateFileDto.filename.includes('.') 
        ? updateFileDto.filename 
        : hasExtension 
          ? `${updateFileDto.filename}.${fileExtension}`
          : updateFileDto.filename;
      
      // Rename on S3
      const s3Result = await this.s3Service.renameFile(file.key, newFilename);
      newKey = s3Result.key;
      newUrl = s3Result.url;
      
      console.log('S3 Result:', s3Result);
    }

    // prepare updated file data
    const fileToUpdate = {
      ...file,
      filename: newFilename,
      key: newKey,
      url: newUrl,
    };

    // update on database
    await this.filesRepository.update(id, fileToUpdate);
    const updatedFile = await this.findOne(id, userId);    
    return updatedFile;
  }

  async remove(id: number, userId?: number): Promise<void> {
    const file = await this.findOne(id, userId);
    
    // Delete file on S3
    await this.s3Service.deleteFile(file.key);
    
    // Delete file on database
    await this.filesRepository.remove(file);
  }

  async uploadFile(file: Express.Multer.File, userId: number, isPublic: boolean = true): Promise<File> {
    // Generar nombre único para evitar colisiones
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = file.originalname.includes('.')
      ? file.originalname.replace(/\.[^/.]+$/, `-${uniqueSuffix}$&`)
      : `${file.originalname}-${uniqueSuffix}`;

    // Upload S3
    const s3Result = await this.s3Service.uploadFile(file, isPublic, filename);

    // Save on database
    const createFileDto: CreateFileDto = {
      filename: filename,
      originalName: file.originalname,
      key: s3Result.key,
      url: s3Result.url,
      mimeType: file.mimetype,
      size: file.size,
      isPublic,
      userId,
    };

    return this.create(createFileDto);
  }

  async uploadExternalImage(externalImageDto: ExternalImageDto, userId: number): Promise<File> {
    // Generate unique name to avoid collisions
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = externalImageDto.filename.includes('.')
      ? externalImageDto.filename.replace(/\.[^/.]+$/, `-${uniqueSuffix}$&`)
      : `${externalImageDto.filename}-${uniqueSuffix}.jpg`;

    // Upload S3
    const s3Result = await this.s3Service.uploadFileFromUrl(
      externalImageDto.imageUrl,
      filename,
      externalImageDto.isPublic,
    );

    // Get the actual file size
    let size = 0;
    try {
      const response = await fetch(externalImageDto.imageUrl);
      const contentLength = response.headers.get('content-length');
      size = contentLength ? parseInt(contentLength) : 0;
    } catch (error) {
      console.warn('Could not determine file size:', error);
    }

    // Save on database
    const createFileDto: CreateFileDto = {
      filename: filename,
      originalName: externalImageDto.filename,
      key: s3Result.key,
      url: s3Result.url,
      mimeType: 'image/jpeg',
      size: size,
      isPublic: externalImageDto.isPublic,
      userId,
    };

    return this.create(createFileDto);
  }

  async searchUnsplashImages(searchImagesDto: SearchImagesDto): Promise<any> {
    return this.unsplashService.searchImages(
      searchImagesDto.query,
      searchImagesDto.page,
      searchImagesDto.perPage,
    );
  }

  async getFileUrl(id: number, userId?: number): Promise<string> {
    const file = await this.findOne(id, userId);
    return file.url;
  }

  async getDownloadUrl(id: number, userId?: number): Promise<string> {
    const file = await this.findOne(id, userId);
    return this.s3Service.getFileUrl(file.key);
  }
}