import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TasksGateway } from './tasks.gateway';
import { PrismaModule } from '../prisma/prisma.module';
import { CommentsModule } from '../comments/comments.module';
import { ActivitiesModule } from '../activities/activities.module';
import { InvitesModule } from '../invites/invites.module';

@Module({
  imports: [PrismaModule, CommentsModule, ActivitiesModule, InvitesModule],
  controllers: [TasksController],
  providers: [TasksService, TasksGateway]
})
export class TasksModule {}
