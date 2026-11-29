import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';

import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';

import { RolesGuard } from '../common/guards/roles.guard.js';
import { EventPolicyGuard } from '../common/guards/event-policy.guard.js';

import { CheckEventPolicy } from '../common/decorators/event-policy.decorator.js';

import type {
  AuthUser,
  CreateEventInput,
  UpdateEventInput,
  UpdateSessionInput,
  EventSession,
} from './events.types.js';

import { EventsService } from './events.service.js';

interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

@Controller('events')
export class EventsController {
  constructor(
    private readonly eventsService: EventsService,
  ) {}

  // GET ALL EVENTS

  // GET /api/events

  @Get()
  @UseGuards(JwtAuthGuard)
  getEvents(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventsService.findAll(
      req.user,
    );
  }

  // CREATE EVENT

  // POST /api/events

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.ORGANIZER)
  createEvent(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateEventInput,
  ) {
    return this.eventsService.createEvent(
      req.user,
      body,
    );
  }

  // UPDATE EVENT
  

  // PATCH /api/events/:id

  @Patch(':id')
  @UseGuards(
    JwtAuthGuard,
    EventPolicyGuard,
  )
  @CheckEventPolicy('update')
  updateEvent(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdateEventInput,
  ) {
    return this.eventsService.updateEvent(
      id,
      req.user,
      body,
    );
  }

  // GET EVENT SESSIONS

  // GET /api/events/:id/sessions

  @Get(':id/sessions')
  @UseGuards(JwtAuthGuard)
  getEventSessions(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.eventsService.findSessionsByEvent(
      id,
      req.user,
    );
  }

  // CREATE SESSION

  // POST /api/events/:id/sessions

  @Post(':id/sessions')
  @UseGuards(
    JwtAuthGuard,
    EventPolicyGuard,
  )
  @CheckEventPolicy('update')
  createSession(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: Omit<EventSession, 'id' | 'eventId'>,
  ) {
    return this.eventsService.createSession(
      id,
      req.user,
      body,
    );
  }

  // UPDATE SESSION

  // PATCH /api/events/:id/sessions/:sessionId

  @Patch(':id/sessions/:sessionId')
  @UseGuards(
    JwtAuthGuard,
    EventPolicyGuard,
  )
  @CheckEventPolicy('update-session')
  updateSession(
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdateSessionInput,
  ) {
    return this.eventsService.updateSession(
      id,
      sessionId,
      req.user,
      body,
    );
  }
}