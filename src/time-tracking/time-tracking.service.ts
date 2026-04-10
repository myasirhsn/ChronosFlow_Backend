import { Injectable, BadRequestException, Get, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TimeTrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async createLog(data: { 
    taskId: string; 
    userId: string; 
    duration: string; 
    description?: string;
    date?: string;
  }) {
    if (!data.taskId || !data.userId || !data.duration) {
      throw new BadRequestException('taskId, userId, and duration are required');
    }

    await this.prisma.timeLog.create({
      data: {
        taskId: data.taskId,
        userId: data.userId,
        duration: data.duration,
        description: data.description,
        date: data.date ? new Date(data.date) : new Date(),
      },
      include: {
        user: true,
      },
    });

    // Return all time logs for this task so the UI can update
    return this.prisma.timeLog.findMany({
      where: { taskId: data.taskId },
      include: { user: true },
      orderBy: { createdAt: 'desc' } as any
    });
  }

  /**
   * Parses duration strings like "1h 30m", "45m", "2h" into total minutes.
   */
  parseDurationToMinutes(duration: string): number {
    let totalMinutes = 0;
    const parts = duration.toLowerCase().split(' ');
    
    parts.forEach(part => {
      if (part.endsWith('h')) {
        totalMinutes += parseInt(part) * 60;
      } else if (part.endsWith('m')) {
        totalMinutes += parseInt(part);
      } else if (!isNaN(parseInt(part))) {
        // Fallback for just numbers, assume minutes
        totalMinutes += parseInt(part);
      }
    });

    return totalMinutes;
  }

  /**
   * Formats minutes back into "Xh Ym" string.
   */
  formatMinutesToDuration(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  }

  async getWeeklyStats(userId: string) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const logs = await this.prisma.timeLog.findMany({
      where: {
        userId,
        date: { gte: sevenDaysAgo }
      }
    });

    // Initialize map for the last 7 days
    const stats: Record<string, number> = {};
    for (let i = 0; i < 7; i++) {
       const d = new Date();
       d.setDate(d.getDate() - i);
       stats[d.toISOString().split('T')[0]] = 0;
    }

    logs.forEach(log => {
      const dateKey = log.date.toISOString().split('T')[0];
      if (stats[dateKey] !== undefined) {
        stats[dateKey] += this.parseDurationToMinutes(log.duration);
      }
    });

    return Object.entries(stats).map(([date, minutes]) => ({
      date,
      minutes,
      label: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase()
    })).reverse();
  }
}
