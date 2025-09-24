import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { S3Service } from '../../s3.service';
import * as AWS from 'aws-sdk';
import { MockFileHelper } from '../helpers/mock-file.helper';

// Mock más robusto de AWS S3
jest.mock('aws-sdk', () => {
  const mockS3 = {
    upload: jest.fn().mockReturnThis(),
    deleteObject: jest.fn().mockReturnThis(),
    copyObject: jest.fn().mockReturnThis(),
    promise: jest.fn()
  };

  return {
    S3: jest.fn(() => mockS3)
  };
});

describe('S3Service', () => {
  let s3Service: S3Service;
  let configService: ConfigService;
  let mockS3Instance: any;

  // Configuración mock más completa
  const mockConfig = {
    'AWS_ACCESS_KEY_ID': 'test-access-key',
    'AWS_SECRET_ACCESS_KEY': 'test-secret-key', 
    'AWS_REGION': 'us-east-1',
    'AWS_BUCKET_NAME': 'test-bucket'
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        S3Service,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              // Devuelve un valor por defecto para cualquier clave no definida
              return mockConfig[key] || 'default-value';
            })
          }
        }
      ]
    }).compile();

    s3Service = module.get<S3Service>(S3Service);
    configService = module.get<ConfigService>(ConfigService);
    mockS3Instance = new AWS.S3();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('should upload file successfully', async () => {
      const mockMulterFile = MockFileHelper.createMockFile();

      const mockResult = {
        Key: 'test-key',
        Location: 'https://test-url.com'
      };

      mockS3Instance.promise.mockResolvedValue(mockResult);

      const result = await s3Service.uploadFile(mockMulterFile);

      expect(result).toEqual({
        key: mockResult.Key,
        url: mockResult.Location
      });
      
      expect(mockS3Instance.upload).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: mockMulterFile.originalname,
        Body: mockMulterFile.buffer,
        ContentType: mockMulterFile.mimetype,
        ACL: 'public-read'
      });
    });

    it('should throw BadRequestException on upload error', async () => {
      const mockMulterFile = MockFileHelper.createMockFile();

      mockS3Instance.promise.mockRejectedValue(new Error('Upload failed'));

      await expect(s3Service.uploadFile(mockMulterFile))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('uploadFileFromUrl', () => {
    it('should upload file from URL successfully', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const mockFilename = 'test-image.jpg';

      // Mock global fetch
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        headers: {
          get: jest.fn().mockReturnValue('image/jpeg')
        },
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(10))
      });

      const mockResult = {
        Key: mockFilename,
        Location: 'https://test-url.com'
      };

      mockS3Instance.promise.mockResolvedValue(mockResult);

      const result = await s3Service.uploadFileFromUrl(mockImageUrl, mockFilename);

      expect(result).toEqual({
        key: mockResult.Key,
        url: mockResult.Location
      });
    });

    it('should throw BadRequestException on fetch error', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false
      });

      await expect(s3Service.uploadFileFromUrl('invalid-url', 'test.jpg'))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('getFileUrl', () => {
    it('should return correct file URL', () => {
      const key = 'test-file.jpg';
      
      // Este método debería ser síncrono, no async
      const result = s3Service.getFileUrl(key);

      expect(result).toBe('https://test-bucket.s3.amazonaws.com/test-file.jpg');
    });

    it('should throw BadRequestException when key is empty', () => {
      // Usar función, no async/await ya que es síncrono
      expect(() => s3Service.getFileUrl(''))
        .toThrow(BadRequestException);
    });

    it('should throw BadRequestException when key is null', () => {
      expect(() => s3Service.getFileUrl(null as any))
        .toThrow(BadRequestException);
    });
  });

  describe('deleteFile', () => {
    it('should delete file successfully', async () => {
      mockS3Instance.promise.mockResolvedValue({});

      await s3Service.deleteFile('test-key');

      expect(mockS3Instance.deleteObject).toHaveBeenCalledWith({
        Bucket: 'test-bucket',
        Key: 'test-key'
      });
    });

    it('should throw BadRequestException on delete error', async () => {
      mockS3Instance.promise.mockRejectedValue(new Error('Delete failed'));

      await expect(s3Service.deleteFile('test-key'))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('renameFile', () => {
    it('should rename file successfully', async () => {
      const oldKey = 'old-file.jpg';
      const newFilename = 'new-file.jpg';

      mockS3Instance.promise.mockResolvedValue({});

      const result = await s3Service.renameFile(oldKey, newFilename);

      expect(result.key).toBe(newFilename);
      expect(mockS3Instance.copyObject).toHaveBeenCalled();
      expect(mockS3Instance.deleteObject).toHaveBeenCalled();
    });

    it('should preserve extension when new filename has no extension', async () => {
      const oldKey = 'old-file.jpg';
      const newFilename = 'new-file';

      mockS3Instance.promise.mockResolvedValue({});

      const result = await s3Service.renameFile(oldKey, newFilename);

      expect(result.key).toBe('new-file.jpg');
    });

    it('should handle files without extension', async () => {
      const oldKey = 'old-file';
      const newFilename = 'new-file';

      mockS3Instance.promise.mockResolvedValue({});

      const result = await s3Service.renameFile(oldKey, newFilename);

      expect(result.key).toBe('new-file');
    });
  });
});