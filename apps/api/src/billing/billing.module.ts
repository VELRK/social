import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PlansService } from './plans.service';
import { PlansController } from './plans.controller';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionsController } from './subscriptions.controller';
import { EntitlementsService } from './entitlements.service';
import { FeatureFlagsService } from './feature-flags.service';
import { FeatureFlagsController } from './feature-flags.controller';

@Module({
  imports: [AuditModule],
  controllers: [PlansController, SubscriptionsController, FeatureFlagsController],
  providers: [PlansService, SubscriptionsService, EntitlementsService, FeatureFlagsService],
  exports: [PlansService, SubscriptionsService, EntitlementsService],
})
export class BillingModule {}
