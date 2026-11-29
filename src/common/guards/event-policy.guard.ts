import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';
import { Request } from 'express';

import {
  EVENT_POLICY_KEY,
  EventAction,
} from '../decorators/event-policy.decorator.js';

import { EventPolicy } from '../../events/policies/event.policy.js';
import { EventsService } from '../../events/events.service.js';

import {
  AuthUser,
  Event,
} from '../../events/events.types.js';

type AuthenticatedRequest = Request & {
  user?: AuthUser;
  event?: Event;
  params: {
    id?: string | string[];
    sessionId?: string | string[];
  };
};

@Injectable()
export class EventPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly eventsService: EventsService,
    private readonly eventPolicy: EventPolicy,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const action = this.reflector.getAllAndOverride<EventAction>(
      EVENT_POLICY_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!action) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const user = request.user;

    if (!user) {
      throw new UnauthorizedException(
        'Authentication required',
      );
    }

    const rawEventId = request.params.id;

    const eventId = Array.isArray(rawEventId)
      ? rawEventId[0]
      : rawEventId;

    if (!eventId) {
      throw new NotFoundException('Event not found');
    }

    const event = this.eventsService.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    switch (action) {
      case 'read': {
        if (!this.eventPolicy.canRead(user, event)) {
          throw new NotFoundException('Event not found');
        }
        break;
      }

      case 'update': {
        this.eventPolicy.assertCanUpdateEvent(user, event);
        break;
      }

      case 'delete': {
        this.checkEventModification(user, event, 'delete');
        break;
      }

      case 'publish': {
        this.checkEventModification(user, event, 'publish');
        break;
      }

      case 'update-session': {
        const rawSessionId = request.params.sessionId;

        const sessionId = Array.isArray(rawSessionId)
          ? rawSessionId[0]
          : rawSessionId;

        if (!sessionId) {
          throw new NotFoundException('Session not found');
        }

        const session =
          this.eventsService.findSessionById(sessionId);

        if (!session || session.eventId !== event.id) {
          throw new NotFoundException('Session not found');
        }

        this.eventPolicy.assertCanUpdateSession(
          user,
          event,
          session,
        );

        break;
      }

      default:
        throw new ForbiddenException(
          'Unsupported authorization action',
        );
    }

    request.event = event;

    return true;
  }

  private checkEventModification(
    user: AuthUser,
    event: Event,
    action: 'delete' | 'publish',
  ): void {
    if (
      user.role === 'organizer' &&
      event.createdBy !== user.userId
    ) {
      throw new NotFoundException('Event not found');
    }

    const allowed =
      action === 'delete'
        ? this.eventPolicy.canDelete(user, event)
        : this.eventPolicy.canPublish(user, event);

    if (!allowed) {
      throw new ForbiddenException(
        'You are not allowed to perform this action',
      );
    }
  }
}