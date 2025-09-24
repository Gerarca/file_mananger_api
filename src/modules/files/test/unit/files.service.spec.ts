import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { FilesService } from '../../files.service';
import { S3Service } from '../../s3.service';
import { UnsplashService } from '../../unsplash.service';
import { File } from '../../entities/file.entity';
import { CreateFileDto } from '../../dto/create-file.dto';
import { UpdateFileDto } from '../../dto/update-file.dto';
import { ExternalImageDto } from '../../dto/external-image.dto';
import { SearchImagesDto } from '../../dto/search-images.dto';
import { MockFileHelper } from '../helpers/mock-file.helper';

describe('FilesService', () => {
  let filesService: FilesService;
  let filesRepository: Repository<File>;
  let s3Service: S3Service;
  let unsplashService: UnsplashService;

  const mockFile: File = {
    id: 1,
    filename: 'test-file.jpg',
    originalName: 'test-file.jpg',
    key: 'test-key-123',
    url: 'https://bucket.s3.amazonaws.com/test-key-123',
    mimeType: 'image/jpeg',
    size: 1024,
    isPublic: true,
    userId: 1,
    user: {
      id: 1,
      email: 'test@example.com',
      password: 'hashed',
      files: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      isActive: true
    },
    createdAt: new Date()
  };

  const mockCreateFileDto: CreateFileDto = {
    filename: 'test-file.jpg',
    originalName: 'test-file.jpg',
    key: 'test-key-123',
    url: 'https://bucket.s3.amazonaws.com/test-key-123',
    mimeType: 'image/jpeg',
    size: 1024,
    isPublic: true,
    userId: 1
  };

  const mockUpdateFileDto: UpdateFileDto = {
    filename: 'updated-file.jpg',
    key: 'updated-key-123',
    url: 'https://bucket.s3.amazonaws.com/updated-key-123'
  };

  const mockExternalImageDto: ExternalImageDto = {
    imageUrl: 'https://example.com/image.jpg',
    filename: 'external-image.jpg',
    isPublic: true
  };

  const mockSearchImagesDto: SearchImagesDto = {
    query: 'nature',
    page: 1,
    perPage: 10
  };

  const mockFilesRepository = {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn()
  };

  const mockS3Service = {
    uploadFile: jest.fn(),
    uploadFileFromUrl: jest.fn(),
    getFileUrl: jest.fn(),
    deleteFile: jest.fn(),
    renameFile: jest.fn()
  };

  const mockUnsplashService = {
    searchImages: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        {
          provide: getRepositoryToken(File),
          useValue: mockFilesRepository
        },
        {
          provide: S3Service,
          useValue: mockS3Service
        },
        {
          provide: UnsplashService,
          useValue: mockUnsplashService
        }
      ]
    }).compile();

    filesService = module.get<FilesService>(FilesService);
    filesRepository = module.get<Repository<File>>(getRepositoryToken(File));
    s3Service = module.get<S3Service>(S3Service);
    unsplashService = module.get<UnsplashService>(UnsplashService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new file successfully', async () => {
      mockFilesRepository.create.mockReturnValue(mockFile);
      mockFilesRepository.save.mockResolvedValue(mockFile);

      const result = await filesService.create(mockCreateFileDto);

      expect(result).toEqual(mockFile);
      expect(mockFilesRepository.create).toHaveBeenCalledWith({
        ...mockCreateFileDto,
        user: { id: mockCreateFileDto.userId }
      });
      expect(mockFilesRepository.save).toHaveBeenCalledWith(mockFile);
    });
  });

  describe('findAll', () => {
    it('should return all files when no userId is provided', async () => {
      const files = [mockFile];
      mockFilesRepository.find.mockResolvedValue(files);

      const result = await filesService.findAll();

      expect(result).toEqual(files);
      expect(mockFilesRepository.find).toHaveBeenCalledWith({
        where: {},
        relations: ['user'],
        order: { createdAt: 'DESC' }
      });
    });

    it('should return files for specific user when userId is provided', async () => {
      const files = [mockFile];
      mockFilesRepository.find.mockResolvedValue(files);

      const result = await filesService.findAll(1);

      expect(result).toEqual(files);
      expect(mockFilesRepository.find).toHaveBeenCalledWith({
        where: { userId: 1 },
        relations: ['user'],
        order: { createdAt: 'DESC' }
      });
    });
  });

  describe('findOne', () => {
    it('should return a file by id', async () => {
      mockFilesRepository.findOne.mockResolvedValue(mockFile);

      const result = await filesService.findOne(1);

      expect(result).toEqual(mockFile);
      expect(mockFilesRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['user']
      });
    });

    it('should return a file by id and userId', async () => {
      mockFilesRepository.findOne.mockResolvedValue(mockFile);

      const result = await filesService.findOne(1, 1);

      expect(result).toEqual(mockFile);
      expect(mockFilesRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, userId: 1 },
        relations: ['user']
      });
    });

    it('should throw NotFoundException when file is not found', async () => {
      mockFilesRepository.findOne.mockResolvedValue(null);

      await expect(filesService.findOne(999)).rejects.toThrow(NotFoundException);
      await expect(filesService.findOne(999)).rejects.toThrow('File not found');
    });
  });

  describe('findByUser', () => {
    it('should return files for a specific user', async () => {
      const files = [mockFile];
      mockFilesRepository.find.mockResolvedValue(files);

      const result = await filesService.findByUser(1);

      expect(result).toEqual(files);
      expect(mockFilesRepository.find).toHaveBeenCalledWith({
        where: { userId: 1 },
        relations: ['user'],
        order: { createdAt: 'DESC' }
      });
    });
  });

  describe('update', () => {
    it('should update file filename and rename on S3', async () => {
      const updatedFile = { 
        ...mockFile, 
        filename: 'updated-file.jpg',
        key: 'updated-key-123',
        url: 'https://bucket.s3.amazonaws.com/updated-key-123'
      };
      
      const s3Result = { 
        key: 'updated-key-123', 
        url: 'https://bucket.s3.amazonaws.com/updated-key-123' 
      };

      // Mock para la primera llamada a findOne (buscar el archivo existente)
      const findOneSpy = jest.spyOn(filesService, 'findOne')
        .mockResolvedValueOnce(mockFile) // Primera llamada: archivo original
        .mockResolvedValueOnce(updatedFile); // Segunda llamada: archivo actualizado

      mockS3Service.renameFile.mockResolvedValue(s3Result);
      mockFilesRepository.update.mockResolvedValue({ affected: 1 });

      const result = await filesService.update(1, mockUpdateFileDto);

      // Verificar que se llamó a renameFile con los parámetros correctos
      expect(mockS3Service.renameFile).toHaveBeenCalledWith(
        mockFile.key, 
        mockUpdateFileDto.filename
      );
      
      // Verificar que se llamó a update del repositorio con los datos correctos
      expect(mockFilesRepository.update).toHaveBeenCalledWith(1, {
        ...mockFile,
        filename: 'updated-file.jpg',
        key: 'updated-key-123',
        url: 'https://bucket.s3.amazonaws.com/updated-key-123'
      });

      // Verificar que findOne fue llamado 2 veces
      expect(findOneSpy).toHaveBeenCalledTimes(2);
      
      // Limpiar el spy
      findOneSpy.mockRestore();
    });

    it('should not rename on S3 if filename is not changed', async () => {
      const updateDtoWithoutFilenameChange = { 
        ...mockUpdateFileDto, 
        filename: mockFile.filename 
      };
      
      const findOneSpy = jest.spyOn(filesService, 'findOne')
        .mockResolvedValueOnce(mockFile)
        .mockResolvedValueOnce(mockFile);

      mockFilesRepository.update.mockResolvedValue({ affected: 1 });

      const result = await filesService.update(1, updateDtoWithoutFilenameChange);

      expect(mockS3Service.renameFile).not.toHaveBeenCalled();
      
      findOneSpy.mockRestore();
    });
  });

  describe('remove', () => {
    it('should delete a file from S3 and database', async () => {
      jest.spyOn(filesService, 'findOne').mockResolvedValue(mockFile);
      mockS3Service.deleteFile.mockResolvedValue(undefined);
      mockFilesRepository.remove.mockResolvedValue(mockFile);

      await filesService.remove(1);

      expect(mockS3Service.deleteFile).toHaveBeenCalledWith(mockFile.key);
      expect(mockFilesRepository.remove).toHaveBeenCalledWith(mockFile);
    });
  });

  describe('uploadFile', () => {
    it('should upload a file to S3 and save to database', async () => {
      const mockMulterFile = MockFileHelper.createMockFile();

      const s3Result = {
        key: 'unique-filename-123.jpg',
        url: 'https://bucket.s3.amazonaws.com/unique-filename-123.jpg'
      };

      mockS3Service.uploadFile.mockResolvedValue(s3Result);
      mockFilesRepository.create.mockReturnValue(mockFile);
      mockFilesRepository.save.mockResolvedValue(mockFile);

      const result = await filesService.uploadFile(mockMulterFile, 1, true);

      expect(mockS3Service.uploadFile).toHaveBeenCalledWith(
        mockMulterFile,
        true,
        expect.stringContaining('test-')
      );
      expect(mockFilesRepository.save).toHaveBeenCalled();
    });
  });

  describe('uploadExternalImage', () => {
    it('should upload external image to S3 and save to database', async () => {
      const s3Result = {
        key: 'external-image-123.jpg',
        url: 'https://bucket.s3.amazonaws.com/external-image-123.jpg'
      };

      mockS3Service.uploadFileFromUrl.mockResolvedValue(s3Result);
      mockFilesRepository.create.mockReturnValue(mockFile);
      mockFilesRepository.save.mockResolvedValue(mockFile);

      // Mock fetch
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: {
          get: jest.fn().mockReturnValue('1024')
        },
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(10))
      });

      const result = await filesService.uploadExternalImage(mockExternalImageDto, 1);

      expect(mockS3Service.uploadFileFromUrl).toHaveBeenCalledWith(
        mockExternalImageDto.imageUrl,
        expect.stringContaining('external-image-'),
        mockExternalImageDto.isPublic
      );
      expect(mockFilesRepository.save).toHaveBeenCalled();
    });
  });

  describe('searchUnsplashImages', () => {
    it('should search images on Unsplash', async () => {
      const unsplashResult = { results: [] };
      mockUnsplashService.searchImages.mockResolvedValue(unsplashResult);

      const result = await filesService.searchUnsplashImages(mockSearchImagesDto);

      expect(result).toEqual(unsplashResult);
      expect(mockUnsplashService.searchImages).toHaveBeenCalledWith(
        mockSearchImagesDto.query,
        mockSearchImagesDto.page,
        mockSearchImagesDto.perPage
      );
    });
  });

  describe('getFileUrl', () => {
    it('should return file URL', async () => {
      jest.spyOn(filesService, 'findOne').mockResolvedValue(mockFile);

      const result = await filesService.getFileUrl(1);

      expect(result).toBe(mockFile.url);
    });
  });

  describe('getDownloadUrl', () => {
    it('should return download URL from S3', async () => {
      const downloadUrl = 'https://s3-download-url.com';
      jest.spyOn(filesService, 'findOne').mockResolvedValue(mockFile);
      mockS3Service.getFileUrl.mockResolvedValue(downloadUrl);

      const result = await filesService.getDownloadUrl(1);

      expect(result).toBe(downloadUrl);
      expect(mockS3Service.getFileUrl).toHaveBeenCalledWith(mockFile.key);
    });
  });
});