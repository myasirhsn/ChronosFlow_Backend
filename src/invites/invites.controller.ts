import { Controller, Post, Body, Get, Param, BadRequestException, Patch, Delete } from '@nestjs/common';
import { InvitesService } from './invites.service';
import { ProjectRole } from '../common/enums';

@Controller('invites')
export class InvitesController {
  constructor(private readonly invitesService: InvitesService) {}

  @Post('send')
  async sendInvite(
    @Body() body: { email: string; projectId: string; role: ProjectRole; creatorId: string }
  ) {
    if (!body.email || !body.projectId || !body.role || !body.creatorId) {
      throw new BadRequestException('Missing required invitation fields');
    }
    return this.invitesService.createInvite(body.email, body.projectId, body.role, body.creatorId);
  }

  @Post('accept')
  async acceptInvite(@Body() body: { token: string; userId: string }) {
    if (!body.token || !body.userId) {
      throw new BadRequestException('Missing token or userId');
    }
    return this.invitesService.acceptInvite(body.token, body.userId);
  }

  @Post('project/:projectId/join-direct')
  async joinDirect(
    @Param('projectId') projectId: string,
    @Body() body: { userId: string; role: ProjectRole }
  ) {
    if (!body.userId || !body.role) {
      throw new BadRequestException('Missing userId or role');
    }
    return this.invitesService.joinDirect(projectId, body.userId, body.role);
  }

  @Get('project/:projectId/members')
  async getMembers(@Param('projectId') projectId: string) {
    return this.invitesService.getProjectMembers(projectId);
  }
  
  @Patch('project/:projectId/members/:userId/status')
  async updateMemberStatus(
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
    @Body() body: { requesterId: string; isActive: boolean }
  ) {
    if (!body.requesterId) throw new BadRequestException('Missing requesterId');
    return this.invitesService.updateMemberStatus(projectId, userId, body.requesterId, body.isActive);
  }

  @Delete('project/:projectId/members/:userId')
  async removeMember(
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
    @Body() body: { requesterId: string }
  ) {
    if (!body.requesterId) throw new BadRequestException('Missing requesterId');
    return this.invitesService.removeMember(projectId, userId, body.requesterId);
  }
}
