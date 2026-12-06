export enum NotificationType {
  NEW_EVENT = 'new_event',
  EVENT_UPDATED = 'event_updated',
  EVENT_CANCELLED = 'event_cancelled',
}

export class NotificationDto {
  id!: string;
  userId!: string;
  type!: NotificationType;
  title!: string;
  message!: string;
  eventId!: string;
  isRead!: boolean;
  createdAt!: Date;
}
export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  eventId: string;
}
