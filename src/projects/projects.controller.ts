import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ProjectsService } from './projects.service';

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async getProjects(@Query('userId') userId?: string, @Query('email') email?: string) {
    return this.projectsService.findAll(userId, email);
  }

  @Post()
  async createProject(@Body() body: { name: string; description?: string; creatorId?: string }) {
    return this.projectsService.create(body.name, body.description, body.creatorId);
  }
}
