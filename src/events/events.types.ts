
import { Role } from '../common/enums/role.enum.js';

export interface AuthUser {
  userId: string;
  email: string;
  role: Role;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  eventDate: string;
  category: string;
  isPublished: boolean;

  // Authenticated event owner
  createdBy: string;

  // Uploaded event poster filename
  posterUrl?: string;
}

export interface EventSession {
  id: string;
  eventId: string;
  title: string;
  startsAt: string;
  endsAt: string;
  room: string;
}

export type CreateEventInput = Omit<
  Event,
  'id' | 'createdBy'
>;

export type UpdateEventInput = Partial<
  Omit<Event, 'id' | 'createdBy'>
>;

export type UpdateSessionInput = Partial<
  Omit<EventSession, 'id' | 'eventId'>
>;
