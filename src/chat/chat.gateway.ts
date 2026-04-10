import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';

@WebSocketGateway({
  cors: { origin: '*' },
})
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  @SubscribeMessage('joinConversation')
  handleJoinConversation(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.join(`conv:${data.conversationId}`);
    return { status: 'joined', conversationId: data.conversationId };
  }

  @SubscribeMessage('leaveConversation')
  handleLeaveConversation(
    @MessageBody() data: { conversationId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(`conv:${data.conversationId}`);
    return { status: 'left' };
  }

  @SubscribeMessage('sendMessage')
  async handleSendMessage(
    @MessageBody() data: { conversationId: string; senderId: string; content: string; replyToId?: string },
  ) {
    try {
      const message = await this.chatService.createMessage(
        data.conversationId,
        data.senderId,
        data.content,
        data.replyToId,
      );
      // Broadcast to the conversation room
      this.server.to(`conv:${data.conversationId}`).emit('newMessage', {
        conversationId: data.conversationId,
        message,
      });
      // Also broadcast a conversation list refresh signal to all online users
      this.server.emit('conversationUpdated', { conversationId: data.conversationId });
      return { status: 'success', message };
    } catch (error) {
      console.error('Chat socket error:', error);
      return { status: 'error', message: error.message };
    }
  }

  @SubscribeMessage('toggleMessageReaction')
  async handleToggleReaction(
    @MessageBody() data: { conversationId: string; messageId: string; userId: string; emoji: string },
  ) {
    try {
      const result = await this.chatService.toggleReaction(data);
      this.server.to(`conv:${data.conversationId}`).emit('messageReactionUpdated', result);
      return { status: 'success', ...result };
    } catch (error) {
      console.error('Socket reaction error:', error);
      return { status: 'error', message: error.message };
    }
  }
}
