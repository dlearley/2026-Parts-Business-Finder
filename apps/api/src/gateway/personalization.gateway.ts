import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

interface PersonalizationUpdate {
  userId: string;
  type: 'content' | 'segment' | 'rule' | 'theme';
  data: any;
}

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: '/personalization',
})
export class PersonalizationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private userSockets: Map<string, Set<string>> = new Map();

  handleConnection(client: Socket) {
    const userId = client.handshake.query.userId as string;

    if (userId) {
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);

      console.log(`User ${userId} connected (socket: ${client.id})`);
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.handshake.query.userId as string;

    if (userId && this.userSockets.has(userId)) {
      this.userSockets.get(userId)!.delete(client.id);

      if (this.userSockets.get(userId)!.size === 0) {
        this.userSockets.delete(userId);
      }

      console.log(`User ${userId} disconnected (socket: ${client.id})`);
    }
  }

  @SubscribeMessage('personalization:content-updated')
  handleContentUpdated(
    @MessageBody() data: { userId: string },
    @ConnectedSocket() client: Socket
  ) {
    console.log(`Content update requested for user ${data.userId}`);

    client.emit('personalization:content-updated', {
      message: 'Content updated',
      timestamp: new Date(),
    });
  }

  @SubscribeMessage('personalization:segment-changed')
  handleSegmentChanged(
    @MessageBody() data: { userId: string; segments: string[] },
    @ConnectedSocket() client: Socket
  ) {
    console.log(`Segment changed for user ${data.userId}:`, data.segments);

    client.emit('personalization:segment-changed', {
      segments: data.segments,
      timestamp: new Date(),
    });
  }

  @SubscribeMessage('personalization:rules-updated')
  handleRulesUpdated(@ConnectedSocket() client: Socket) {
    console.log('Rules updated, notifying client');

    client.emit('personalization:rules-updated', {
      message: 'Rules have been updated',
      timestamp: new Date(),
    });
  }

  notifyContentUpdate(userId: string, content: any) {
    const socketIds = this.userSockets.get(userId);

    if (socketIds && socketIds.size > 0) {
      for (const socketId of socketIds) {
        this.server.to(socketId).emit('personalization:content-updated', {
          content,
          timestamp: new Date(),
        });
      }
    }
  }

  notifySegmentChange(userId: string, segments: string[]) {
    const socketIds = this.userSockets.get(userId);

    if (socketIds && socketIds.size > 0) {
      for (const socketId of socketIds) {
        this.server.to(socketId).emit('personalization:segment-changed', {
          segments,
          timestamp: new Date(),
        });
      }
    }
  }

  notifyRuleUpdate(affectedUserIds: string[]) {
    for (const userId of affectedUserIds) {
      const socketIds = this.userSockets.get(userId);

      if (socketIds && socketIds.size > 0) {
        for (const socketId of socketIds) {
          this.server.to(socketId).emit('personalization:rules-updated', {
            message: 'Personalization rules updated',
            timestamp: new Date(),
          });
        }
      }
    }
  }

  broadcastThemeChange(theme: any) {
    this.server.emit('personalization:theme-changed', {
      theme,
      timestamp: new Date(),
    });
  }

  getConnectedUsers(): string[] {
    return Array.from(this.userSockets.keys());
  }

  getConnectionCount(userId: string): number {
    return this.userSockets.get(userId)?.size || 0;
  }
}
