import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { WhatsAppAccountService } from './whatsapp-account.service';
import { WhatsAppTemplatesService } from './whatsapp-templates.service';
import { WhatsAppCampaignsService } from './whatsapp-campaigns.service';
import { WhatsAppWebhooksService } from './whatsapp-webhooks.service';
import {
  CreateWhatsAppCampaignDto,
  CreateWhatsAppTemplateDto,
  QueryConversionsDto,
  QueryWhatsAppListDto,
  UpdateWhatsAppAccountDto,
  UpdateWhatsAppCampaignDto,
  UpdateWhatsAppTemplateDto,
} from './dto/whatsapp.dto';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

@ApiTags('whatsapp')
@ApiBearerAuth()
@Controller('whatsapp')
export class WhatsAppController {
  constructor(
    private readonly accounts: WhatsAppAccountService,
    private readonly templates: WhatsAppTemplatesService,
    private readonly campaigns: WhatsAppCampaignsService,
    private readonly webhooks: WhatsAppWebhooksService,
  ) {}

  @Get('account')
  @RequirePermission('whatsapp.view')
  async account(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.accounts.get(user));
  }

  @Put('account')
  @RequirePermission('whatsapp.update')
  async updateAccount(@CurrentUser() user: AuthUser, @Body() dto: UpdateWhatsAppAccountDto) {
    return ApiResponse.ok(await this.accounts.update(user, dto), 'WhatsApp connection saved');
  }

  @Get('templates')
  @RequirePermission('whatsapp.view')
  async listTemplates(@CurrentUser() user: AuthUser, @Query() query: QueryWhatsAppListDto) {
    const result = await this.templates.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('templates')
  @RequirePermission('whatsapp.create')
  async createTemplate(@CurrentUser() user: AuthUser, @Body() dto: CreateWhatsAppTemplateDto) {
    return ApiResponse.ok(await this.templates.create(user, dto), 'Template created');
  }

  @Get('templates/:id')
  @RequirePermission('whatsapp.view')
  async getTemplate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.templates.findOne(user, id));
  }

  @Patch('templates/:id')
  @RequirePermission('whatsapp.update')
  async updateTemplate(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateWhatsAppTemplateDto,
  ) {
    return ApiResponse.ok(await this.templates.update(user, id, dto), 'Template updated');
  }

  @Delete('templates/:id')
  @RequirePermission('whatsapp.delete')
  async deleteTemplate(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.templates.remove(user, id), 'Template deleted');
  }

  @Post('templates/:id/media')
  @RequirePermission('whatsapp.update')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }))
  async uploadTemplateMedia(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return ApiResponse.ok(await this.templates.uploadHeader(user, id, file), 'Template media uploaded');
  }

  @Get('campaigns')
  @RequirePermission('whatsapp.view')
  async listCampaigns(@CurrentUser() user: AuthUser, @Query() query: QueryWhatsAppListDto) {
    const result = await this.campaigns.list(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }

  @Post('campaigns')
  @RequirePermission('whatsapp.create')
  async createCampaign(@CurrentUser() user: AuthUser, @Body() dto: CreateWhatsAppCampaignDto) {
    return ApiResponse.ok(await this.campaigns.create(user, dto), 'Campaign created');
  }

  @Get('campaigns/:id')
  @RequirePermission('whatsapp.view')
  async getCampaign(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.campaigns.findOne(user, id));
  }

  @Patch('campaigns/:id')
  @RequirePermission('whatsapp.update')
  async updateCampaign(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateWhatsAppCampaignDto,
  ) {
    return ApiResponse.ok(await this.campaigns.update(user, id, dto), 'Campaign updated');
  }

  @Delete('campaigns/:id')
  @RequirePermission('whatsapp.delete')
  async deleteCampaign(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.campaigns.remove(user, id), 'Campaign deleted');
  }

  @Post('campaigns/:id/run')
  @RequirePermission('whatsapp.send')
  async runCampaign(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.campaigns.run(user, id), 'Campaign run finished');
  }

  @Get('conversions')
  @RequirePermission('whatsapp.view')
  async conversions(@CurrentUser() user: AuthUser, @Query() query: QueryConversionsDto) {
    const result = await this.webhooks.listConversions(user, query);
    return ApiResponse.paginated(result.items, result.total, result.page, result.pageSize);
  }
}
