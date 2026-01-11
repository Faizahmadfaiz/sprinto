import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { CompanyModule } from './company/company.module';
import { PolicyModule } from './policy/policy.module';
import { TemplateModule } from './template/template.module';
import { AcknowledgementModule } from './acknowledgement/acknowledgement.module';
import { EscalationModule } from './escalation/escalation.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { entities } from './entities';

/**
 * AppModule
 * 
 * Root module of the application.
 * Configures:
 * - Database connection (TypeORM)
 * - Background job scheduling (@nestjs/schedule)
 * - Feature modules
 * - Global configuration
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ScheduleModule.forRoot(), // Enable cron jobs
    TypeOrmModule.forRoot({
      type: process.env.DB_TYPE === 'postgres' ? 'postgres' : 'sqlite',
      database: process.env.DB_DATABASE || 'sprinto.db',
      host: process.env.DB_HOST,
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      entities: entities,
      synchronize: process.env.NODE_ENV !== 'production', // Auto-sync schema in dev
      logging: process.env.NODE_ENV === 'development',
    }),
    CompanyModule,
    PolicyModule,
    TemplateModule,
    AcknowledgementModule,
    EscalationModule,
    SchedulerModule,
  ],
})
export class AppModule {}
