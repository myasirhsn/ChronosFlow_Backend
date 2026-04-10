import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProjectsModule } from './projects/projects.module';
import { TasksModule } from './tasks/tasks.module';
import { CommentsModule } from './comments/comments.module';
import { TimeTrackingModule } from './time-tracking/time-tracking.module';
import { AttachmentsModule } from './attachments/attachments.module';
import { ActivitiesModule } from './activities/activities.module';
import { InvitesModule } from './invites/invites.module';
import { ChatModule } from './chat/chat.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule, 
    AuthModule, 
    UsersModule, 
    ProjectsModule, 
    TasksModule, 
    CommentsModule, 
    TimeTrackingModule, 
    AttachmentsModule, 
    ActivitiesModule,
    InvitesModule,
    ChatModule
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
