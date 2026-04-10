import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectRole } from '../common/enums';

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId?: string, email?: string) {
    if (!userId) {
      return (this.prisma as any).project.findMany();
    }
    return (this.prisma as any).project.findMany({
      where: {
        OR: [
          {
            members: {
              some: {
                userId: userId,
              },
            },
          },
          {
            invites: {
              some: {
                email: email,
                status: 'PENDING',
              },
            },
          },
        ],
      },
    });
  }

  async create(name: string, description?: string, creatorId?: string) {
    return (this.prisma as any).$transaction(async (tx: any) => {
      const project = await tx.project.create({
        data: {
          name,
          description,
          creatorId,
        },
      });

      if (creatorId) {
        await tx.projectMember.create({
          data: {
            projectId: project.id,
            userId: creatorId,
            role: ProjectRole.TEAM_LEAD, // Creator is defaults to Team Lead
          },
        });
      }

      return project;
    });
  }
}
