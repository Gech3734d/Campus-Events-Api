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
    // ADMIN can view all events.
    if (user.role === Role.ADMIN) {
      return [...this.events];
    }

    // ORGANIZER can view only owned events.
    if (user.role === Role.ORGANIZER) {
      return this.events.filter(
        (event) => event.createdBy === user.userId,
      );
    }

    // STUDENT can view published events only.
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

    // ADMIN can view sessions under any event.
    if (user.role === Role.ADMIN) {
      return this.sessions.filter(
        (session) => session.eventId === eventId,
      );
    }

    // ORGANIZER can access sessions under own events.
    if (user.role === Role.ORGANIZER) {
      if (event.createdBy !== user.userId) {
        throw new NotFoundException('Event not found');
      }

      return this.sessions.filter(
        (session) => session.eventId === eventId,
      );
    }

    // STUDENT can view sessions under published events.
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
    // Only ADMIN and ORGANIZER can create events.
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

      // Never trust owner ID from request body.
      createdBy: user.userId,
    };

    this.events.push(event);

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

    // Verify role and ownership.
    this.eventPolicy.assertCanUpdateEvent(
      user,
      event,
    );

    // Update only allowed properties.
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

    // ADMIN or owning ORGANIZER only.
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
    // STEP 1: Find parent event.
    const event = this.findById(eventId);

    if (!event) {
      throw new NotFoundException(
        'Event not found',
      );
    }

    // STEP 2: Find session.
    const session = this.findSessionById(sessionId);

    if (!session) {
      throw new NotFoundException(
        'Session not found',
      );
    }

    // STEP 3: Verify session-parent relationship.
    if (session.eventId !== event.id) {
      throw new NotFoundException(
        'Session not found',
      );
    }

    // STEP 4: Check authorization.
    this.eventPolicy.assertCanUpdateSession(
      user,
      event,
      session,
    );

    // STEP 5: Update allowed fields.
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
}