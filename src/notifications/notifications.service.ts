import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';

import { UsersService } from '../users/users.service.js';
import type { Event } from '../events/events.types.js';
import { Role } from '../common/enums/role.enum.js';

import {
  CreateNotificationInput,
  NotificationDto,
  NotificationType,
} from './dto/notification.dto.js';

import { NotificationsGateway } from './notifications.gateway.js';

@Injectable()
export class NotificationsService {
  private readonly notifications: NotificationDto[] = [];

  constructor(
    private readonly usersService: UsersService,
    private readonly gateway: NotificationsGateway,
  ) {}

  /**
   * Create a notification, save it in memory,
   * and send it to the user through WebSocket.
   */
  private createNotification(
    input: CreateNotificationInput,
  ): NotificationDto {
    const notification: NotificationDto = {
      id: randomUUID(),
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      eventId: input.eventId,
      isRead: false,
      createdAt: new Date(),
    };

    this.notifications.push(notification);

    this.gateway.sendToUser(
      input.userId,
      notification,
    );

    return notification;
  }

  /**
   * Get all registered student users.
   */
  private getStudentUsers() {
    return this.usersService
      .findAll()
      .filter((user) => user.role === Role.STUDENT);
  }

  /**
   * Notify all students when a new event is published.
   */
  notifyNewEvent(event: Event): void {
    if (!event.isPublished) {
      return;
    }

    for (const student of this.getStudentUsers()) {
      this.createNotification({
        userId: student.id,
        type: NotificationType.NEW_EVENT,
        title: 'New Campus Event',
        message: `${event.title} has been published.`,
        eventId: event.id,
      });
    }
  }

  /**
   * Notify all students when a published event is updated.
   */
  notifyEventUpdated(event: Event): void {
    if (!event.isPublished) {
      return;
    }

    for (const student of this.getStudentUsers()) {
      this.createNotification({
        userId: student.id,
        type: NotificationType.EVENT_UPDATED,
        title: 'Event Updated',
        message: `${event.title} has been updated.`,
        eventId: event.id,
      });
    }
  }

  /**
   * Notify all students when an event is cancelled.
   */
  notifyEventCancelled(event: Event): void {
    for (const student of this.getStudentUsers()) {
      this.createNotification({
        userId: student.id,
        type: NotificationType.EVENT_CANCELLED,
        title: 'Event Cancelled',
        message: `${event.title} has been cancelled.`,
        eventId: event.id,
      });
    }
  }

  /**
   * Get notifications belonging to one user.
   * Newest notifications appear first.
   */
  getMyNotifications(userId: string): NotificationDto[] {
    return this.notifications
      .filter(
        (notification) => notification.userId === userId,
      )
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime(),
      );
  }

  /**
   * Get the number of unread notifications for one user.
   */
  getUnreadCount(userId: string): number {
    return this.notifications.filter(
      (notification) =>
        notification.userId === userId &&
        !notification.isRead,
    ).length;
  }

  /**
   * Mark one notification as read.
   * A user can only update their own notification.
   */
  markAsRead(
    notificationId: string,
    userId: string,
  ): NotificationDto {
    const notification = this.notifications.find(
      (item) =>
        item.id === notificationId &&
        item.userId === userId,
    );

    if (!notification) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    notification.isRead = true;

    return notification;
  }

  /**
   * Mark all notifications belonging to one user as read.
   */
  markAllAsRead(userId: string): {
    message: string;
    updatedCount: number;
  } {
    let updatedCount = 0;

    for (const notification of this.notifications) {
      if (
        notification.userId === userId &&
        !notification.isRead
      ) {
        notification.isRead = true;
        updatedCount++;
      }
    }

    return {
      message: 'All notifications marked as read',
      updatedCount,
    };
  }
}
