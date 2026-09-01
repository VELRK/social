import { Module } from '@nestjs/common';
import { AccessModulesService } from './access-modules.service';
import { AccessModulesController } from './access-modules.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [AuditModule],
  controllers: [AccessModulesController],
  providers: [AccessModulesService],
})
export class AccessModulesModule {}
