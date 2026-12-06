
import {
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AuthUser } from '../events/events.types.js';

import { NotificationsService } from './notifications.service.js';

type AuthenticatedRequest = Request & {
  user: AuthUser;
};

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  // GET MY NOTIFICATIONS
  @Get()
  getMyNotifications(
    @Req() req: AuthenticatedRequest,
  ) {
    return {
      notifications:
        this.notificationsService.getMyNotifications(
          req.user.userId,
        ),
      unreadCount:
        this.notificationsService.getUnreadCount(
          req.user.userId,
        ),
    };
  }

  // GET UNREAD COUNT
  @Get('unread-count')
  getUnreadCount(
    @Req() req: AuthenticatedRequest,
  ) {
    return {
      unreadCount:
        this.notificationsService.getUnreadCount(
          req.user.userId,
        ),
    };
  }

  // MARK ALL AS READ
  @Patch('read-all')
  markAllAsRead(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAllAsRead(
      req.user.userId,
    );
  }

  // MARK ONE NOTIFICATION AS READ
  @Patch(':id/read')
  markAsRead(
    @Param('id') notificationId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.notificationsService.markAsRead(
      notificationId,
      req.user.userId,
    );
  }
}
