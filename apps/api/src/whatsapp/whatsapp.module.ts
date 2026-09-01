import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BillingModule } from '../billing/billing.module';
import { WhatsAppAccountService } from './whatsapp-account.service';
import { WhatsAppTemplatesService } from './whatsapp-templates.service';
import { WhatsAppCampaignsService } from './whatsapp-campaigns.service';
import { WhatsAppWebhooksService } from './whatsapp-webhooks.service';
import { MetaCloudAdapter } from './meta-cloud.adapter';
import { WhatsAppController } from './whatsapp.controller';
import { MetaWebhookController } from './meta-webhook.controller';

@Module({
  imports: [AuditModule, BillingModule],
  controllers: [WhatsAppController, MetaWebhookController],
  providers: [
    WhatsAppAccountService,
    WhatsAppTemplatesService,
    WhatsAppCampaignsService,
    WhatsAppWebhooksService,
    MetaCloudAdapter,
  ],
  exports: [WhatsAppWebhooksService],
})
export class WhatsAppModule {}
