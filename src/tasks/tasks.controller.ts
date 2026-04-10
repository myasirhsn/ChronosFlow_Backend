import { Controller, Get, Post, Body, Patch, Param, Query } from '@nestjs/common';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  async getTasks(@Query('projectId') projectId?: string) {
    return this.tasksService.findAll(projectId);
  }

  @Post()
  async createTask(@Body() body: any) {
    return this.tasksService.create(body);
  }

  @Patch(':id/status')
  async updateTaskStatus(
    @Param('id') id: string, 
    @Body() body: { status: string; userId: string }
  ) {
    return this.tasksService.updateStatus(id, body.status, body.userId);
  }

  @Patch(':id')
  async updateTask(
    @Param('id') id: string,
    @Body() body: any
  ) {
    return this.tasksService.update(id, body);
  }
}
