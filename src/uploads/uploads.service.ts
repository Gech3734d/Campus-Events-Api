import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { EventsService } from '../events/events.service.js';
import { AuthUser } from '../events/events.types.js';

import type { Express } from 'express';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

@Injectable()
export class UploadsService {
  private readonly uploadDirectory = join(
    process.cwd(),
    'uploads',
    'event-posters',
  );

  constructor(
    private readonly eventsService: EventsService,
  ) {}

  async uploadPoster(
    eventId: string,
    user: AuthUser,
    file: Express.Multer.File,
  ) {
    // Check permission BEFORE saving the file.
    this.eventsService.assertCanUploadPoster(eventId, user);

    if (!file) {
      throw new NotFoundException('File not provided');
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
      'File size exceeds the 5MB limit',
);
    }

    const extension =
      file.mimetype === 'image/jpeg' ? '.jpg' : '.png';

    const filename = `${randomUUID()}${extension}`;

    await mkdir(this.uploadDirectory, { recursive: true });

    const filePath = join(this.uploadDirectory, filename);

    try {
      await writeFile(filePath, file.buffer);

      this.eventsService.setPoster(
        eventId,
        user,
        filename,
      );

      return {
        message: 'Event poster uploaded successfully',
        eventId,
        posterUrl: `/api/events/${eventId}/poster`,
      };
    } catch (error) {
      // Remove the newly saved file if updating the event fails.
      await unlink(filePath).catch(() => undefined);

      throw error;
    }
  }

  async getPoster(
    eventId: string,
    user: AuthUser,
  ) {
    const event = this.eventsService.getPosterEvent(
      eventId,
      user,
    );

    const filename = event.posterUrl!;

    const filePath = join(this.uploadDirectory, filename);

    try {
      const buffer = await readFile(filePath);

      const mimetype = filename.endsWith('.jpg')
        ? 'image/jpeg'
        : 'image/png';

      return {
        buffer,
        mimetype,
      };
    } catch {
      throw new NotFoundException('Poster file not found');
    }
  }
}
