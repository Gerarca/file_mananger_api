import { Readable } from 'stream';

export class MockFileHelper {
  static createMockFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
    const mockStream = new Readable();
    mockStream._read = () => {}; 
    
    return {
      fieldname: 'file',
      originalname: 'test.jpg',
      encoding: '7bit',
      mimetype: 'image/jpeg',
      size: 1024,
      buffer: Buffer.from('test buffer'),
      stream: mockStream,
      destination: '/tmp',
      filename: 'test.jpg',
      path: '/tmp/test.jpg',
      ...overrides
    };
  }

  static createMockFileWithoutStream(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
    const { stream, ...restOverrides } = overrides;
    
    return this.createMockFile({
      stream: undefined,
      ...restOverrides
    });
  }
}