import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { Role } from '../../common/enums/role.enum.js';
import { AuthUser } from '../events.types.js';

export interface EventResource {
  id: string;
  title: string;
  createdBy: string;
  isPublished: boolean;
}

export interface SessionResource {
  id: string;
  eventId: string;
  title: string;
}

@Injectable()
export class EventPolicy {
  // CHECK READ PERMISSION

  canRead(
    user: AuthUser | undefined,
    event: EventResource,
  ): boolean {
    // Published events can be viewed.
    if (event.isPublished) {
      return true;
    }

    // ADMIN can view unpublished events.
    if (user?.role === Role.ADMIN) {
      return true;
    }

    // ORGANIZER can view their own unpublished events.
    if (
      user?.role === Role.ORGANIZER &&
      event.createdBy === user.userId
    ) {
      return true;
    }

    return false;
  }

  // CHECK UPDATE PERMISSION

  canUpdate(
    user: AuthUser,
    event: EventResource,
  ): boolean {
    // ADMIN can update any event.
    if (user.role === Role.ADMIN) {
      return true;
    }

    // ORGANIZER can update only their own events.
    if (
      user.role === Role.ORGANIZER &&
      event.createdBy === user.userId
    ) {
      return true;
    }

    return false;
  }
  // ASSERT UPDATE PERMISSION

  assertCanUpdateEvent(
    user: AuthUser,
    event: EventResource,
  ): void {
    // ADMIN can update any event.
    if (user.role === Role.ADMIN) {
      return;
    }

    // ORGANIZER ownership check.
    if (user.role === Role.ORGANIZER) {
      if (event.createdBy !== user.userId) {
        throw new NotFoundException(
          'Event not found',
        );
      }

      return;
    }

    // STUDENT cannot update events.
    throw new ForbiddenException(
      'Students cannot update events',
    );
  }

  // CHECK DELETE PERMISSION

  canDelete(
    user: AuthUser,
    event: EventResource,
  ): boolean {
    return this.canUpdate(user, event);
      }

  // CHECK PUBLISH PERMISSION

  canPublish(
    user: AuthUser,
    event: EventResource,
  ): boolean {
    return this.canUpdate(user, event);
  }

  // CHECK SESSION MANAGEMENT

  canManageSessions(
    user: AuthUser,
    event: EventResource,
  ): boolean {
    return this.canUpdate(user, event);
  }

  // ASSERT SESSION UPDATE PERMISSION

  assertCanUpdateSession(
    user: AuthUser,
    event: EventResource,
    session: SessionResource,
  ): void {
    // Verify session belongs to the parent event.
    if (session.eventId !== event.id) {
      throw new NotFoundException(
        'Session not found',
      );
    }

    // ADMIN can update any session.
    if (user.role === Role.ADMIN) {
      return;
    }

    // ORGANIZER can update sessions of their own events.
    if (user.role === Role.ORGANIZER) {
      if (event.createdBy !== user.userId) {
        throw new NotFoundException(
          'Session not found',
        );
      }

      return;
    }

    // STUDENT cannot update sessions.
    throw new ForbiddenException(
      'Students cannot update sessions',
    );
  }
}