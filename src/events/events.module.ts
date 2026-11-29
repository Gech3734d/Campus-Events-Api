import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';

import { RolesGuard } from '../common/guards/roles.guard.js';
import { EventPolicyGuard } from '../common/guards/event-policy.guard.js';

import { EventsController } from './events.controller.js';
import { EventsService } from './events.service.js';
import { EventPolicy } from './policies/event.policy.js';

@Module({
  imports: [
    AuthModule,
  ],
  controllers: [
    EventsController,
  ],
  providers: [
    EventsService,
    EventPolicy,
    EventPolicyGuard,
    RolesGuard,
  ],
  exports: [
    EventsService,
    EventPolicy,
  ],
})
export class EventsModule {}