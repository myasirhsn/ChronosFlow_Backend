import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ActivitiesService } from '../activities/activities.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activitiesService: ActivitiesService
  ) {}

  async create(data: { content: string; taskId: string; userId: string; parentId?: string }) {
    const comment = await (this.prisma as any).comment.create({
      data: {
        content: data.content,
        taskId: data.taskId,
        userId: data.userId,
        parentId: data.parentId || null,
      },
      include: {
        user: true,
        task: { include: { project: true } },
        reactions: { include: { user: true } },
      },
    });

    // Log Activity
    if (comment.task) {
      await this.activitiesService.createActivity({
        action: 'commented on',
        target: comment.task.title,
        type: 'comment',
        userId: data.userId,
        projectId: comment.task.projectId
      });
    }

    return comment;
  }

  async toggleReaction(data: { commentId: string; userId: string; emoji: string }) {
    const existing = await (this.prisma as any).commentReaction.findUnique({
      where: {
        userId_commentId_emoji: {
          userId: data.userId,
          commentId: data.commentId,
          emoji: data.emoji,
        },
      },
    });

    if (existing) {
      await (this.prisma as any).commentReaction.delete({
        where: { id: existing.id },
      });
      return { action: 'removed', emoji: data.emoji, commentId: data.commentId };
    } else {
      const created = await (this.prisma as any).commentReaction.create({
        data: {
          emoji: data.emoji,
          userId: data.userId,
          commentId: data.commentId,
        },
        include: { user: true },
      });
      return { action: 'added', reaction: created, commentId: data.commentId };
    }
  }
}
