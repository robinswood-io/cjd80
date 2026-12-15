import { Module, type NestModule, type MiddlewareConsumer } from '@nestjs/common';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
// ServeStaticModule n'est plus nécessaire - le SpaFallbackController gère tout
// import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './common/database/database.module';
import { StorageModule } from './common/storage/storage.module';
import { AuthModule } from './auth/auth.module';
import { HealthModule } from './health/health.module';
import { IdeasModule } from './ideas/ideas.module';
import { EventsModule } from './events/events.module';
import { EventOperationsModule } from './event-operations/event-operations.module';
import { SetupModule } from './setup/setup.module';
import { BrandingModule } from './branding/branding.module';
import { AdminModule } from './admin/admin.module';
import { GitHubModule } from './github/github.module';
import { MembersModule } from './members/members.module';
import { MemberStatusesModule } from './member-statuses/member-statuses.module';
import { PatronsModule } from './patrons/patrons.module';
import { LoansModule } from './loans/loans.module';
import { ToolsModule } from './tools/tools.module';
import { NetworkModule } from './network/network.module';
import { FederationModule } from './federation/federation.module';
import { FormsModule } from './forms/forms.module';
import { TrainingsModule } from './trainings/trainings.module';
import { AuditModule } from './audit/audit.module';

import { FinancialModule } from './financial/financial.module';
import { TrackingModule } from './tracking/tracking.module';
import { FeaturesModule } from './features/features.module';
import { NotificationsModule } from './notifications/notifications.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { AutomationsModule } from './automations/automations.module';
import { MinIOModule } from './integrations/minio/minio.module';
import { EmailModule } from './common/email/email.module';
import { SchedulerModule } from './common/scheduler/scheduler.module';
import { DbMonitoringInterceptor } from './common/interceptors/db-monitoring.interceptor';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TransformResponseInterceptor } from './common/interceptors/transform-response.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

const isDevelopment = process.env.NODE_ENV !== 'production';
// Limite augmentée en prod: 1000 req/min au lieu de 100 (trop restrictif)
const throttlerLimit = isDevelopment ? 10000 : 1000;

@Module({
  imports: [
    // Configuration globale (remplacé par ConfigModule personnalisé)
    ConfigModule,
    // Rate limiting global
    ThrottlerModule.forRoot([
      {
        ttl: 60000, // 1 minute
        limit: throttlerLimit, // 1000 requêtes en prod, 10k en dev/test
        ignoreUserAgents: [/healthcheck/i], // Ignorer les healthchecks
      },
    ]),
    // Schedule pour les tâches cron
    ScheduleModule.forRoot(),
    // Modules de base
    DatabaseModule,
    StorageModule,
    AuthModule,
    HealthModule,
    IdeasModule,
    EventsModule,
    EventOperationsModule,
    SetupModule,
    BrandingModule,
    AdminModule,
    GitHubModule,
    MembersModule,
    MemberStatusesModule,
    PatronsModule,
    LoansModule,
    ToolsModule,
    NetworkModule,
    FederationModule,
    FormsModule,
    TrainingsModule,
    AuditModule,
    FinancialModule,
    TrackingModule,
    FeaturesModule,
    NotificationsModule,
    IntegrationsModule,
    AutomationsModule,
    MinIOModule,
    EmailModule,
    SchedulerModule,
    // ViteModule DÉSACTIVÉ - NextJS gère maintenant le routing et les fichiers statiques
    // ViteModule,
  ],
  controllers: [],
  providers: [
    // Interceptors globaux
    {
      provide: APP_INTERCEPTOR,
      useClass: DbMonitoringInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformResponseInterceptor,
    },
    // Exception filter global
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
    // Rate limiting guard global
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(_consumer: MiddlewareConsumer) {
    // NextJS gère le routing et les fichiers statiques
    // NestJS gère uniquement les routes /api/*
  }
}
