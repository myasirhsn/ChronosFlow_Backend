import { WebSocketGateway, WebSocketServer, SubscribeMessage, MessageBody } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { TasksService } from './tasks.service';
import { CommentsService } from '../comments/comments.service';
import { InvitesService } from '../invites/invites.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class TasksGateway {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly tasksService: TasksService,
    private readonly commentsService: CommentsService,
    private readonly invitesService: InvitesService,
  ) {}

  @SubscribeMessage('moveTask')
  async handleMoveTask(@MessageBody() data: { taskId: string; newStatus: string; userId: string }) {
    try {
      const updatedTask = await this.tasksService.updateStatus(data.taskId, data.newStatus, data.userId);
      const sanitizedTask = { ...updatedTask, project: undefined };
      this.server.emit('taskMoved', sanitizedTask);
      return { status: 'success' };
    } catch (error) {
      console.error('Socket task move error:', error);
      return { status: 'error', message: error.message };
    }
  }

  @SubscribeMessage('postComment')
  async handlePostComment(@MessageBody() data: { taskId: string; userId: string; content: string; parentId?: string }) {
    try {
      const newComment = await this.commentsService.create(data);
      this.server.emit('commentAdded', { taskId: data.taskId, comment: newComment });
      return { status: 'success', comment: newComment };
    } catch (error) {
      console.error('Socket comment error:', error);
      return { status: 'error', message: error.message };
    }
  }

  @SubscribeMessage('toggleReaction')
  async handleToggleReaction(@MessageBody() data: { commentId: string; userId: string; emoji: string }) {
    try {
      const result = await this.commentsService.toggleReaction(data);
      this.server.emit('reactionUpdated', result);
      return { status: 'success', ...result };
    } catch (error) {
      console.error('Socket reaction error:', error);
      return { status: 'error', message: error.message };
    }
  }

  @SubscribeMessage('updateMemberStatus')
  async handleUpdateMemberStatus(
    @MessageBody() data: { projectId: string; userId: string; requesterId: string; isActive: boolean }
  ) {
    try {
      await this.invitesService.updateMemberStatus(
        data.projectId, data.userId, data.requesterId, data.isActive
      );
      // Broadcast to everyone so the affected member sees the change in real-time
      this.server.emit('memberStatusChanged', {
        projectId: data.projectId,
        userId: data.userId,
        isActive: data.isActive,
      });
      return { status: 'success' };
    } catch (error) {
      console.error('Socket member status error:', error);
      return { status: 'error', message: error.message };
    }
  }
}
