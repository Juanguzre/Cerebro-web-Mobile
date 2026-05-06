import {
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { getUserIdFromAccessToken } from '../common/utils/jwt.utils';

export const PVP_SOCKET_PATH = '/api/pvp-ws/socket.io';

export type PvpRealtimeEventName =
  | 'match.started'
  | 'player.finished'
  | 'match.finished'
  | 'player.forfeit'
  | 'match.forfeit';

@WebSocketGateway({
  cors: {
    origin: true,
    credentials: true,
  },
  path: PVP_SOCKET_PATH,
  transports: ['websocket'],
})
export class PvpEventsGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly logger = new Logger(PvpEventsGateway.name);

  @WebSocketServer()
  private server!: Server;

  async handleConnection(client: Socket) {
    const token = this.extractAccessToken(client);
    const userId = token ? getUserIdFromAccessToken(token) : null;

    if (!userId) {
      this.logger.warn(`Rejected socket connection: ${client.id}`);
      client.emit('pvp.error', {
        message: 'No se pudo autenticar la conexion en tiempo real.',
      });
      client.disconnect(true);
      return;
    }

    client.data.userId = userId;
    await client.join(this.buildUserRoom(userId));
    this.logger.debug(`Socket connected user=${userId} socket=${client.id}`);
  }

  handleDisconnect(client: Socket) {
    const userId = this.normalizeUserId(client.data?.userId);
    if (!userId) return;
    this.logger.debug(`Socket disconnected user=${userId} socket=${client.id}`);
  }

  onModuleDestroy() {
    if (this.server) {
      this.server.removeAllListeners();
    }
  }

  emit(
    eventName: PvpRealtimeEventName,
    userIds: string[],
    payload: Record<string, unknown>,
  ) {
    if (!this.server) return;

    const sentAt = new Date().toISOString();
    const uniqueUserIds = [...new Set(userIds.map((userId) => this.normalizeUserId(userId)).filter(Boolean))] as string[];

    for (const userId of uniqueUserIds) {
      this.server.to(this.buildUserRoom(userId)).emit(eventName, {
        event: eventName,
        sentAt,
        ...payload,
      });
    }
  }

  private buildUserRoom(userId: string) {
    return `user:${userId}`;
  }

  private extractAccessToken(client: Socket): string | null {
    const authToken =
      typeof client.handshake.auth?.token === 'string'
        ? client.handshake.auth.token.trim()
        : '';
    if (authToken) return authToken;

    const authorizationHeader = client.handshake.headers.authorization;
    if (typeof authorizationHeader === 'string') {
      const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
      if (match?.[1]) {
        return match[1].trim();
      }
    }

    return null;
  }

  private normalizeUserId(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const normalized = value.trim();
    return normalized || null;
  }
}
