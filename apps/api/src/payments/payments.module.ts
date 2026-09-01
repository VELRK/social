import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { PaymentLinksService } from './payment-links.service';
import { PaymentLinksController } from './payment-links.controller';
import { AuditModule } from '../audit/audit.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';

@Module({
  imports: [AuditModule, WhatsAppModule],
  controllers: [PaymentsController, PaymentLinksController],
  providers: [PaymentsService, PaymentLinksService],
  exports: [PaymentsService, PaymentLinksService],
})
export class PaymentsModule {}
