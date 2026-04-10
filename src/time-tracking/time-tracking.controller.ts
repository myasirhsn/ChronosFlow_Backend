import { Controller, Post, Body, Get, Query, BadRequestException } from '@nestjs/common';
import { TimeTrackingService } from './time-tracking.service';

@Controller('time-tracking')
export class TimeTrackingController {
  constructor(private readonly timeTrackingService: TimeTrackingService) {}

  @Post()
  async logTime(@Body() body: { 
    taskId: string; 
    userId: string; 
    duration: string; 
    description?: string;
    date?: string;
  }) {
    return this.timeTrackingService.createLog(body);
  }

  @Get('stats')
  async getStats(@Query('userId') userId: string) {
    if (!userId) throw new BadRequestException('userId is required');
    return this.timeTrackingService.getWeeklyStats(userId);
  }
}
