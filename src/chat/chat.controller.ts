import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ChatService } from './chat.service';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  getConversations(@Query('userId') userId: string) {
    return this.chatService.getConversations(userId);
  }

  @Post('conversations')
  createOrGetConversation(
    @Body() dto: { participantIds: string[]; projectId?: string },
  ) {
    return this.chatService.createOrGetConversation(dto.participantIds, dto.projectId);
  }

  @Get('conversations/:id/messages')
  getMessages(@Param('id') id: string) {
    return this.chatService.getMessages(id);
  }

  @Post('conversations/:id/messages')
  sendMessage(
    @Param('id') conversationId: string,
    @Body() dto: { senderId: string; content: string },
  ) {
    return this.chatService.createMessage(conversationId, dto.senderId, dto.content);
  }
}
