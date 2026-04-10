import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ActivitiesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId?: string) {
    return this.prisma.activity.findMany({
      where: userId ? { userId } : {},
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true
          }
        },
        project: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: { timestamp: 'desc' },
      take: 50
    });
  }

  async createActivity(data: {
    action: string;
    target: string;
    type: 'complete' | 'comment' | 'archive' | 'create' | 'update';
    userId: string;
    projectId?: string;
  }) {
    return this.prisma.activity.create({
      data: {
        ...data,
        timestamp: new Date()
      }
    });
  }
}
