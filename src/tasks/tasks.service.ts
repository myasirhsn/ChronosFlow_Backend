import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectRole, TaskStatus } from '../common/enums';
import { ActivitiesService } from '../activities/activities.service';

@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activitiesService: ActivitiesService
  ) {}

  async findAll(projectId?: string) {
    if (!projectId) {
      return (this.prisma as any).task.findMany({
        include: {
          assignees: true,
          comments: { include: { user: true, reactions: { include: { user: true } } } },
          timeLogs: { include: { user: true } },
          attachments: true,
          reporter: true,
          sqa: true,
        },
      });
    }
    return (this.prisma as any).task.findMany({
      where: { projectId },
      include: {
        assignees: true,
        comments: { include: { user: true, reactions: { include: { user: true } } } },
        timeLogs: { include: { user: true } },
        attachments: true,
        reporter: true,
        sqa: true,
      },
    });
  }

  async create(data: any) {
    const task = await (this.prisma as any).task.create({
      data: {
        title: data.title,
        description: data.description,
        acceptanceCriteria: data.acceptanceCriteria,
        priority: data.priority,
        status: data.status,
        type: data.type,
        dueDate: data.dueDate && !isNaN(Date.parse(data.dueDate)) ? new Date(data.dueDate) : null,
        startDate: data.startDate && !isNaN(Date.parse(data.startDate)) ? new Date(data.startDate) : null,
        originalEstimate: data.originalEstimate,
        projectId: data.projectId,
        reporterId: data.reporter?.id,
        assignees: {
          connect: data.assignees?.map((user: any) => ({ id: user.id })) || [],
        },
      },
      include: {
        assignees: true,
        comments: { include: { user: true, reactions: { include: { user: true } } } },
        timeLogs: { include: { user: true } },
        attachments: true,
        reporter: true,
        sqa: true,
      },
    });

    // Log activity
    await this.activitiesService.createActivity({
      action: 'created',
      target: task.title,
      type: 'create',
      userId: data.reporterId || data.reporter?.id,
      projectId: task.projectId
    });

    return task;
  }

  async updateStatus(id: string, newStatus: string, userId: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: { project: true },
    });

    if (!task) throw new Error('Task not found');

    if (task.status === TaskStatus.DONE) {
      throw new Error('Completed tasks cannot be moved back.');
    }

    const member = await this.prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId: task.projectId } },
    });

    const isCreator = task.project.creatorId === userId;
    const role = isCreator ? ProjectRole.TEAM_LEAD : (member?.role as ProjectRole);

    if (!role && !isCreator) throw new Error('You are not a member of this project');

    const allowed = this.isTransitionAllowed(task.status, newStatus, role as any);
    if (!allowed) {
      throw new Error(`Your role (${role}) is not authorized to move task to ${newStatus}`);
    }

    const updatedTask = await (this.prisma as any).task.update({
      where: { id },
      data: { status: newStatus },
      include: {
        assignees: true,
        comments: { include: { user: true, reactions: { include: { user: true } } } },
        timeLogs: { include: { user: true } },
        attachments: true,
        reporter: true,
        sqa: true,
      },
    });

    // Log Activity
    await this.activitiesService.createActivity({
      action: newStatus === TaskStatus.DONE ? 'completed' : 'moved',
      target: updatedTask.title,
      type: newStatus === TaskStatus.DONE ? 'complete' : 'update',
      userId: userId,
      projectId: updatedTask.projectId
    });

    return updatedTask;
  }

  async update(id: string, data: any) {
    const updateData: any = {
      title: data.title,
      description: data.description,
      acceptanceCriteria: data.acceptanceCriteria,
      priority: data.priority,
      status: data.status,
      type: data.type,
      originalEstimate: data.originalEstimate,
    };

    if (data.dueDate !== undefined) {
      updateData.dueDate = data.dueDate && !isNaN(Date.parse(data.dueDate)) ? new Date(data.dueDate) : null;
    }
    if (data.startDate !== undefined) {
      updateData.startDate = data.startDate && !isNaN(Date.parse(data.startDate)) ? new Date(data.startDate) : null;
    }

    if (data.reporter?.id) {
      updateData.reporterId = data.reporter.id;
    }
    
    if (data.sqa?.id) {
      updateData.sqaId = data.sqa.id;
    }

    if (data.assignees) {
      updateData.assignees = {
        set: data.assignees.map((a: any) => ({ id: a.id })),
      };
    }

    return (this.prisma as any).task.update({
      where: { id },
      data: updateData,
      include: {
        assignees: true,
        comments: { include: { user: true, reactions: { include: { user: true } } } },
        timeLogs: { include: { user: true } },
        attachments: true,
        reporter: true,
        sqa: true,
      },
    });
  }

  private isTransitionAllowed(current: string, next: string, role: ProjectRole): boolean {
    const statusIdx: Record<string, number> = {
      [TaskStatus.TODO]: 0,
      [TaskStatus.IN_PROGRESS]: 1,
      [TaskStatus.REVIEW]: 2,
      [TaskStatus.STAGING]: 3,
      [TaskStatus.DONE]: 4,
    };

    const targetIdx = statusIdx[next];
    if (targetIdx === undefined) return true;

    if (role === ProjectRole.DEVELOPER) {
      return targetIdx <= 2;
    }

    if (role === ProjectRole.TEAM_LEAD) {
      return targetIdx <= 3;
    }

    if (role === ProjectRole.SQA) {
      return targetIdx === 4;
    }

    return false;
  }
}
