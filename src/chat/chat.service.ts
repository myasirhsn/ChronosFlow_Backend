import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ChatService {
  constructor(private readonly prisma: PrismaService) {}

  async getConversations(userId: string) {
    const convs = await (this.prisma as any).conversation.findMany({
      where: {
        participants: { some: { userId } },
      },
      include: {
        participants: {
          include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { select: { id: true, name: true } } },
        },
        project: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return convs;
  }

  async createOrGetConversation(participantIds: string[], projectId?: string) {
    // For DMs (2 participants), find existing conversation
    if (participantIds.length === 2) {
      const existing = await (this.prisma as any).conversation.findFirst({
        where: {
          AND: [
            { participants: { some: { userId: participantIds[0] } } },
            { participants: { some: { userId: participantIds[1] } } },
            projectId ? { projectId } : { projectId: null },
          ],
        },
        include: {
          participants: {
            include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { select: { id: true, name: true } } },
          },
          project: { select: { id: true, name: true } },
        },
      });
      if (existing) return existing;
    }

    // Create new conversation
    const conv = await (this.prisma as any).conversation.create({
      data: {
        projectId: projectId || null,
        participants: {
          create: participantIds.map((uid) => ({ userId: uid })),
        },
      },
      include: {
        participants: {
          include: { user: { select: { id: true, name: true, email: true, avatar: true } } },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { sender: { select: { id: true, name: true } } } },
        project: { select: { id: true, name: true } },
      },
    });
    return conv;
  }

  async getMessages(conversationId: string) {
    const conv = await (this.prisma as any).conversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw new NotFoundException('Conversation not found');
    return (this.prisma as any).message.findMany({
      where: { conversationId },
      include: { 
        sender: { select: { id: true, name: true, email: true, avatar: true } },
        replyTo: {
          include: { sender: { select: { id: true, name: true } } }
        },
        reactions: {
          include: { user: { select: { id: true, name: true } } }
        }
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createMessage(conversationId: string, senderId: string, content: string, replyToId?: string) {
    const conv = await (this.prisma as any).conversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw new NotFoundException('Conversation not found');
    return (this.prisma as any).message.create({
      data: { conversationId, senderId, content, replyToId },
      include: { 
        sender: { select: { id: true, name: true, email: true, avatar: true } },
        replyTo: {
          include: { sender: { select: { id: true, name: true } } }
        },
        reactions: {
          include: { user: { select: { id: true, name: true } } }
        }
      },
    });
  }

  async toggleReaction(data: { messageId: string; userId: string; emoji: string }) {
    const existing = await (this.prisma as any).messageReaction.findUnique({
      where: {
        messageId_userId_emoji: {
          messageId: data.messageId,
          userId: data.userId,
          emoji: data.emoji,
        },
      },
    });

    if (existing) {
      await (this.prisma as any).messageReaction.delete({ where: { id: existing.id } });
      return { messageId: data.messageId, userId: data.userId, emoji: data.emoji, action: 'removed' };
    } else {
      const newItem = await (this.prisma as any).messageReaction.create({
        data: {
          messageId: data.messageId,
          userId: data.userId,
          emoji: data.emoji,
        },
        include: { user: { select: { name: true } } }
      });
      return { 
        messageId: data.messageId, 
        userId: data.userId, 
        emoji: data.emoji, 
        action: 'added',
        user: { name: newItem.user.name }
      };
    }
  }
}
