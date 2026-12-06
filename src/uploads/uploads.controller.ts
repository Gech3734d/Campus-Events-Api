
import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  Post,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import type { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AuthUser } from '../events/events.types.js';
import { UploadsService } from './uploads.service.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

type AuthenticatedRequest = Request & {
  user: AuthUser;
};

@Controller('events')
@UseGuards(JwtAuthGuard)
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
  ) {}

  // UPLOAD EVENT POSTER
  @Post(':id/poster')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: {
        fileSize: MAX_FILE_SIZE,
      },
      fileFilter: (_req, file, callback) => {
        const allowedTypes = [
          'image/jpeg',
          'image/png',
        ];

        if (!allowedTypes.includes(file.mimetype)) {
          return callback(
            new BadRequestException(
              'Only JPEG and PNG images are allowed',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  async uploadPoster(
    @Param('id') eventId: string,
    @Req() req: AuthenticatedRequest,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({
            maxSize: MAX_FILE_SIZE,
          }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png)$/,
          }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.uploadsService.uploadPoster(
      eventId,
      req.user,
      file,
    );
  }

  // VIEW EVENT POSTER
  @Get(':id/poster')
  async getPoster(
    @Param('id') eventId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<StreamableFile> {
    const poster = await this.uploadsService.getPoster(
      eventId,
      req.user,
    );

    return new StreamableFile(poster.buffer, {
      type: poster.mimetype,
      disposition: 'inline',
    });
  }
}
