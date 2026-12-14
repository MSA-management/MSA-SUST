import { Global, Module } from '@nestjs/common';
import { ImageUploadService } from './image-upload.service.js';

@Global()
@Module({
  providers: [ImageUploadService],
  exports: [ImageUploadService],
})
export class UploadsModule {}
