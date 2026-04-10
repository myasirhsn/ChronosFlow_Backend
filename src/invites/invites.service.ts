import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { ProjectRole } from '../common/enums';
import * as crypto from 'crypto';

@Injectable()
export class InvitesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) { }

  async createInvite(email: string, projectId: string, role: ProjectRole, creatorId: string) {
    // 1. Verify project exists and requester is the creator
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (!project) throw new NotFoundException('Project not found');
    if (project.creatorId !== creatorId) {
      throw new ForbiddenException('Only the project creator can invite members');
    }

    // 2. Generate a secure token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // Expire in 7 days

    // 3. Create invite in DB
    const invite = await this.prisma.projectInvite.create({
      data: {
        email,
        projectId,
        role,
        token,
        expiresAt,
      },
    });

    // 4. "Send Email" - Log to console for the user to see/copy
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const inviteLink = `${frontendUrl}/invite/accept?token=${token}`;
    console.log(`\n\n[INVITE EMAIL SIMULATION]\nTo: ${email}\nLink: ${inviteLink}\nProject: ${project.name}\nRole: ${role}\n\n`);

    return { 
      message: 'Invitation sent successfully', 
      inviteId: invite.id,
      inviteLink 
    };
  }

  async acceptInvite(token: string, userId: string) {
    // 1. Find the invite
    const invite = await this.prisma.projectInvite.findUnique({
      where: { token },
      include: { project: true },
    });

    if (!invite) throw new NotFoundException('Invalid invitation token');
    if (invite.status !== 'PENDING') throw new BadRequestException('Invitation already used or expired');
    if (new Date() > invite.expiresAt) throw new BadRequestException('Invitation has expired');

    // 2. Use a transaction to ensure atomic join
    return await this.prisma.$transaction(async (tx) => {
      // Check if already a member
      const existingMember = await tx.projectMember.findUnique({
        where: {
          userId_projectId: {
            userId,
            projectId: invite.projectId,
          },
        },
      });

      if (!existingMember) {
        // Create project member
        await tx.projectMember.create({
          data: {
            userId,
            projectId: invite.projectId,
            role: invite.role,
          },
        });
      }

      // Update invite status
      await tx.projectInvite.update({
        where: { id: invite.id },
        data: { status: 'ACCEPTED' },
      });

      return { message: 'Successfully joined the project', projectId: invite.projectId };
    });
  }

  async joinDirect(projectId: string, userId: string, role: ProjectRole) {
    return this.prisma.projectMember.upsert({
      where: {
        userId_projectId: {
          userId,
          projectId,
        },
      },
      update: { role },
      create: {
        userId,
        projectId,
        role,
      },
    });
  }

  async getProjectMembers(projectId: string) {
    return this.prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatar: true,
          },
        },
      },
    });
  }

  async updateMemberStatus(projectId: string, userId: string, requesterId: string, isActive: boolean) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new NotFoundException('Project not found');
    if (project.creatorId !== requesterId) throw new ForbiddenException('Only admins can change member status');
    if (userId === project.creatorId) throw new ForbiddenException('Admin status cannot be changed');

    return this.prisma.projectMember.update({
      where: { userId_projectId: { userId, projectId } },
      data: { isActive },
    });
  }

  async removeMember(projectId: string, userId: string, requesterId: string) {
    const project = await this.prisma.project.findUnique({ where: { id: projectId } });
    if (!project) throw new NotFoundException('Project not found');
    if (project.creatorId !== requesterId) throw new ForbiddenException('Only admins can remove members');
    if (userId === project.creatorId) throw new ForbiddenException('Admin cannot be removed from their own project');

    return this.prisma.projectMember.delete({
      where: { userId_projectId: { userId, projectId } },
    });
  }
}
