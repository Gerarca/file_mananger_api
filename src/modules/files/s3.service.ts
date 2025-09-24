import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';

@Injectable()
export class S3Service {
  private s3: AWS.S3;
  private bucketName: string;

  constructor(private configService: ConfigService) {
    this.s3 = new AWS.S3({
      accessKeyId: configService.get('AWS_ACCESS_KEY_ID'),
      secretAccessKey: configService.get('AWS_SECRET_ACCESS_KEY'),
      region: configService.get('AWS_REGION'), 
    });
    this.bucketName = configService.get('AWS_BUCKET_NAME') || '';
  }

  async uploadFile(file: Express.Multer.File, isPublic: boolean = true, customFilename?: string): Promise<{ key: string; url: string }> {
    const key = customFilename || file.originalname;
    
    const params: AWS.S3.PutObjectRequest = {
      Bucket: this.bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ACL: isPublic ? 'public-read' : 'private',
    };

    try {
      const result = await this.s3.upload(params).promise();
      
      return {
        key: result.Key,
        url: result.Location,
      };
    } catch (error) {
      throw new BadRequestException(`Error uploading file to S3: ${error.message}`);
    }
  }

  async uploadFileFromUrl(imageUrl: string, filename: string, isPublic: boolean = true): Promise<{ key: string; url: string }> {
    try {
      const response = await fetch(imageUrl);
      if (!response.ok) {
        throw new BadRequestException('Failed to fetch image from URL');
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const key = filename;
      const mimeType = response.headers.get('content-type') || 'image/jpeg';

      const params: AWS.S3.PutObjectRequest = {
        Bucket: this.bucketName,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        ACL: isPublic ? 'public-read' : 'private',
      };

      const result = await this.s3.upload(params).promise();
      
      return {
        key: result.Key,
        url: result.Location,
      };
    } catch (error) {
      throw new BadRequestException(`Error uploading file from URL: ${error.message}`);
    }
  }

  getFileUrl(key: string): string {
    if (!key) {
      throw new BadRequestException('File key is required');
    }

    try {
      return `https://${this.bucketName}.s3.amazonaws.com/${key}`;
    } catch (error) {
      throw new BadRequestException(`Error getting file URL: ${error.message}`);
    }
  }

  async deleteFile(key: string): Promise<void> {
    const params: AWS.S3.DeleteObjectRequest = {
      Bucket: this.bucketName,
      Key: key,
    };

    try {
      await this.s3.deleteObject(params).promise();
    } catch (error) {
      throw new BadRequestException(`Error deleting file from S3: ${error.message}`);
    }
  }

  async renameFile(oldKey: string, newFilename: string): Promise<{ key: string; url: string }> {
    try {
      // Extract the extension from the original file correctly
      const lastDotIndex = oldKey.lastIndexOf('.');
      const hasExtension = lastDotIndex !== -1;
      
      // If the new name already includes an extension, use it as is
      // If not, add the original file extension
      const newKey = newFilename.includes('.') 
        ? newFilename 
        : hasExtension 
          ? `${newFilename}.${oldKey.split('.').pop()}`
          : newFilename;

      const params: AWS.S3.CopyObjectRequest = {
        Bucket: this.bucketName,
        CopySource: `${this.bucketName}/${encodeURIComponent(oldKey)}`,
        Key: newKey,
        ACL: 'public-read',
      };

      await this.s3.copyObject(params).promise();
      await this.deleteFile(oldKey);

      return {
        key: newKey,
        url: await this.getFileUrl(newKey),
      };
    } catch (error) {
      throw new BadRequestException(`Error renaming file: ${error.message}`);
    }
  }
}