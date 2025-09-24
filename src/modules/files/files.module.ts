import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios'; 
import { TypeOrmModule } from '@nestjs/typeorm';
import { FilesService } from './files.service';
import { FilesController } from './files.controller';
import { S3Service } from './s3.service';
import { UnsplashService } from './unsplash.service';
import { File } from './entities/file.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([File]),
    HttpModule, 
    AuthModule,
  ],
  controllers: [FilesController],
  providers: [FilesService, S3Service, UnsplashService],
  exports: [FilesService],
})
export class FilesModule {}