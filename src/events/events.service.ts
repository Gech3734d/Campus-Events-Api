
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';

import {
  AuthUser,
  Event,
  EventSession,
  CreateEventInput,
  UpdateEventInput,
  UpdateSessionInput,
} from './events.types.js';

import { EventPolicy } from './policies/event.policy.js';
import { Role } from '../common/enums/role.enum.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class EventsService {
  private readonly events: Event[] = [
    {
      id: 'evt-101',
      title: 'Robotics Showcase',
      description: 'A robotics exhibition',
      location: 'Main Campus',
      eventDate: '2026-12-10',
      category: 'Technology',
      isPublished: true,
      createdBy: 'user-10',
    },
    {
      id: 'evt-102',
      title: 'Student Art Exhibition',
      description: 'Student artwork exhibition',
      location: 'Art Building',
      eventDate: '2026-12-15',
      category: 'Art',
      isPublished: true,
      createdBy: 'user-20',
    },
  ];

  private readonly sessions: EventSession[] = [
    {
      id: 'ses-101',
      eventId: 'evt-101',
      title: 'Introduction to Robotics',
      startsAt: '09:00',
      endsAt: '10:00',
      room: 'Room A',
    },
    {
      id: 'ses-102',
      eventId: 'evt-101',
      title: 'Robot Demonstration',
      startsAt: '10:30',
      endsAt: '11:30',
      room: 'Room B',
    },
    {
      id: 'ses-103',
      eventId: 'evt-102',
      title: 'Painting Exhibition',
      startsAt: '09:00',
      endsAt: '10:00',
      room: 'Art Room',
    },
  ];

  constructor(
    private readonly eventPolicy: EventPolicy,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ==========================================
  // 1. FIND EVENT BY ID
  // ==========================================

  findById(eventId: string): Event | undefined {
    return this.events.find(
      (event) => event.id === eventId,
    );
  }

  // ==========================================
  // 2. FIND SESSION BY ID
  // ==========================================

  findSessionById(
    sessionId: string,
  ): EventSession | undefined {
    return this.sessions.find(
      (session) => session.id === sessionId,
    );
  }

  // ==========================================
  // 3. GET EVENTS BASED ON USER ROLE
  // ==========================================

  findAll(user: AuthUser): Event[] {
    if (user.role === Role.ADMIN) {
      return [...this.events];
    }

    if (user.role === Role.ORGANIZER) {
      return this.events.filter(
        (event) => event.createdBy === user.userId,
      );
    }

    if (user.role === Role.STUDENT) {
      return this.events.filter(
        (event) => event.isPublished,
      );
    }

    throw new ForbiddenException(
      'You cannot view events',
    );
  }

  // ==========================================
  // 4. GET SESSIONS BY EVENT
  // ==========================================

  findSessionsByEvent(
    eventId: string,
    user: AuthUser,
  ): EventSession[] {
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    if (user.role === Role.ADMIN) {
      return this.sessions.filter(
        (session) => session.eventId === eventId,
      );
    }

    if (user.role === Role.ORGANIZER) {
      if (event.createdBy !== user.userId) {
        throw new NotFoundException('Event not found');
      }

      return this.sessions.filter(
        (session) => session.eventId === eventId,
      );
    }

    if (user.role === Role.STUDENT) {
      if (!event.isPublished) {
        throw new NotFoundException('Event not found');
      }

      return this.sessions.filter(
        (session) => session.eventId === eventId,
      );
    }

    throw new ForbiddenException(
      'You cannot view these sessions',
    );
  }

  // ==========================================
  // 5. CREATE EVENT
  // ==========================================

  createEvent(
    user: AuthUser,
    data: CreateEventInput,
  ): Event {
    if (
      user.role !== Role.ADMIN &&
      user.role !== Role.ORGANIZER
    ) {
      throw new ForbiddenException(
        'You cannot create events',
      );
    }

    const event: Event = {
      id: `evt-${Date.now()}-${this.events.length + 1}`,
      title: data.title,
      description: data.description,
      location: data.location,
      eventDate: data.eventDate,
      category: data.category,
      isPublished: data.isPublished ?? false,
      createdBy: user.userId,
    };

    // Save event before sending notifications.
    this.events.push(event);

    // Notify students only when the event is published.
    if (event.isPublished) {
      this.notificationsService.notifyNewEvent(event);
    }

    return event;
  }

  // ==========================================
  // 6. UPDATE EVENT
  // ==========================================

  updateEvent(
    eventId: string,
    user: AuthUser,
    data: UpdateEventInput,
  ): Event {
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    this.eventPolicy.assertCanUpdateEvent(
      user,
      event,
    );

    // Store previous publication status.
    const wasPublished = event.isPublished;

    if (data.title !== undefined) {
      event.title = data.title;
    }

    if (data.description !== undefined) {
      event.description = data.description;
    }

    if (data.location !== undefined) {
      event.location = data.location;
    }

    if (data.eventDate !== undefined) {
      event.eventDate = data.eventDate;
    }

    if (data.category !== undefined) {
      event.category = data.category;
    }

    if (data.isPublished !== undefined) {
      event.isPublished = data.isPublished;
    }

    // Notify students based on publication changes.
    if (wasPublished && !event.isPublished) {
      this.notificationsService.notifyEventCancelled(event);
    } else if (!wasPublished && event.isPublished) {
      this.notificationsService.notifyNewEvent(event);
    } else if (wasPublished && event.isPublished) {
      this.notificationsService.notifyEventUpdated(event);
    }

    return event;
  }

  // ==========================================
  // 7. CREATE SESSION
  // ==========================================

  createSession(
    eventId: string,
    user: AuthUser,
    data: Omit<EventSession, 'id' | 'eventId'>,
  ): EventSession {
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    this.eventPolicy.assertCanUpdateEvent(
      user,
      event,
    );

    const session: EventSession = {
      id: `ses-${Date.now()}-${this.sessions.length + 1}`,
      eventId: event.id,
      title: data.title,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      room: data.room,
    };

    this.sessions.push(session);

    return session;
  }

  // ==========================================
  // 8. UPDATE SESSION
  // ==========================================

  updateSession(
    eventId: string,
    sessionId: string,
    user: AuthUser,
    data: UpdateSessionInput,
  ): EventSession {
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    const session = this.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException('Session not found');
    }

    if (session.eventId !== event.id) {
      throw new NotFoundException('Session not found');
    }

    this.eventPolicy.assertCanUpdateSession(
      user,
      event,
      session,
    );

    if (data.title !== undefined) {
      session.title = data.title;
    }

    if (data.startsAt !== undefined) {
      session.startsAt = data.startsAt;
    }

    if (data.endsAt !== undefined) {
      session.endsAt = data.endsAt;
    }

    if (data.room !== undefined) {
      session.room = data.room;
    }

    return session;
  }

  // ==========================================
  // 9. CHECK POSTER UPLOAD PERMISSION
  // ==========================================

  assertCanUploadPoster(
    eventId: string,
    user: AuthUser,
  ): Event {
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    this.eventPolicy.assertCanUpdateEvent(
      user,
      event,
    );

    return event;
  }

  // ==========================================
  // 10. SAVE POSTER FILENAME
  // ==========================================

  setPoster(
    eventId: string,
    user: AuthUser,
    posterUrl: string,
  ): Event {
    const event = this.assertCanUploadPoster(
      eventId,
      user,
    );

    event.posterUrl = posterUrl;

    return event;
  }

  // ==========================================
  // 11. GET POSTER WITH READ PERMISSION
  // ==========================================

  getPosterEvent(
    eventId: string,
    user: AuthUser,
  ): Event {
    const event = this.findById(eventId);

    if (
      !event ||
      !this.eventPolicy.canRead(user, event)
    ) {
      throw new NotFoundException('Event not found');
    }

    if (!event.posterUrl) {
      throw new NotFoundException(
        'Event poster not found',
      );
    }

    return event;
  }
}
