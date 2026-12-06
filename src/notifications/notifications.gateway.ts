import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import type { Server, Socket } from 'socket.io';

import { Role } from '../common/enums/role.enum.js';
import { NotificationDto } from './dto/notification.dto.js';

interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: '*',
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(
    NotificationsGateway.name,
  );

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(
    client: Socket,
  ): Promise<void> {
    try {
      const token = this.extractToken(client);

      if (!token) {
        client.disconnect();
        return;
      }

      const payload =
        await this.jwtService.verifyAsync<JwtPayload>(
          token,
          {
            secret: this.configService.getOrThrow<string>(
              'JWT_ACCESS_SECRET',
            ),
            algorithms: ['HS256'],
          },
        );

      if (!payload.sub || !payload.role) {
        client.disconnect();
        return;
      }

      // Each user joins a private notification room.
      await client.join(`user:${payload.sub}`);

      client.data.user = {
        userId: payload.sub,
        email: payload.email,
        role: payload.role,
      };

      this.logger.log(
        `User ${payload.sub} connected to notifications`,
      );
    } catch {
      this.logger.warn(
        'Rejected WebSocket connection: invalid token',
      );

      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    const userId = client.data.user?.userId;

    if (userId) {
      this.logger.log(
        `User ${userId} disconnected from notifications`,
      );
    }
  }

  // Send notification to one user's private room.
  sendToUser(
    userId: string,
    notification: NotificationDto,
  ): void {
    this.server
      .to(`user:${userId}`)
      .emit('notification', notification);
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;

    if (typeof authToken === 'string' && authToken.length > 0) {
      return authToken.replace(/^Bearer\s+/i, '');
    }

    const authorization =
      client.handshake.headers.authorization;

    if (typeof authorization === 'string') {
      return authorization.replace(/^Bearer\s+/i, '');
    }

    return undefined;
  }
}
