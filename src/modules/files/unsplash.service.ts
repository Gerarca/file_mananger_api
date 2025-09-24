import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class UnsplashService {
  private accessKey: string;

  constructor(
    private configService: ConfigService,
    private httpService: HttpService,
  ) {
    this.accessKey = this.configService.get('UNSPLASH_ACCESS_KEY') || 'Kcn9PuGyOHf_8TgzhWvYPD9DpqyV6lKrT4Yanw8dW78';
  }

  async searchImages(query: string, page: number = 1, perPage: number = 10): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.get('https://api.unsplash.com/search/photos', {
          params: {
            query,
            page,
            per_page: perPage,
          },
          headers: {
            Authorization: `Client-ID ${this.accessKey}`,
          },
        })
      );

      return response.data;
    } catch (error) {
      throw new BadRequestException(`Error searching images: ${error.message}`);
    }
  }

  async getImageDetails(imageId: string): Promise<any> {
    try {
      const response = await firstValueFrom(
        this.httpService.get(`https://api.unsplash.com/photos/${imageId}`, {
          headers: {
            Authorization: `Client-ID ${this.accessKey}`,
          },
        })
      );

      return response.data;
    } catch (error) {
      throw new BadRequestException(`Error getting image details: ${error.message}`);
    }
  }
}