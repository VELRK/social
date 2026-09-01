import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  WhatsAppAudienceType,
  WhatsAppHeaderType,
  WhatsAppTemplateCategory,
  WhatsAppTemplateStatus,
} from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class QueryWhatsAppListDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateWhatsAppAccountDto {
  @IsOptional()
  @IsString()
  phoneNumberId?: string;

  @IsOptional()
  @IsString()
  wabaId?: string;

  @IsOptional()
  @IsString()
  businessDisplayName?: string;

  @IsOptional()
  @IsString()
  accessToken?: string;

  @IsOptional()
  @IsString()
  verifyToken?: string;

  @IsOptional()
  @IsString()
  appSecret?: string;

  @IsOptional()
  @IsBoolean()
  clearAccessToken?: boolean;
}

export class CreateWhatsAppTemplateDto {
  @IsString()
  @Matches(/^[a-z0-9_]+$/, { message: 'Template name must be lowercase letters, numbers, and underscores' })
  @MinLength(3)
  @MaxLength(512)
  name!: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsEnum(WhatsAppTemplateCategory)
  category?: WhatsAppTemplateCategory;

  @IsOptional()
  @IsEnum(WhatsAppHeaderType)
  headerType?: WhatsAppHeaderType;

  @IsOptional()
  @IsString()
  headerText?: string;

  @IsOptional()
  @IsString()
  headerMediaUrl?: string;

  @IsString()
  @MinLength(1)
  body!: string;

  @IsOptional()
  @IsString()
  footer?: string;

  @IsOptional()
  buttons?: unknown;

  @IsOptional()
  variables?: unknown;

  @IsOptional()
  @IsEnum(WhatsAppTemplateStatus)
  status?: WhatsAppTemplateStatus;
}

export class UpdateWhatsAppTemplateDto {
  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsEnum(WhatsAppTemplateCategory)
  category?: WhatsAppTemplateCategory;

  @IsOptional()
  @IsEnum(WhatsAppHeaderType)
  headerType?: WhatsAppHeaderType;

  @IsOptional()
  @IsString()
  headerText?: string;

  @IsOptional()
  @IsString()
  headerMediaUrl?: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsString()
  footer?: string;

  @IsOptional()
  buttons?: unknown;

  @IsOptional()
  variables?: unknown;

  @IsOptional()
  @IsEnum(WhatsAppTemplateStatus)
  status?: WhatsAppTemplateStatus;
}

export class CreateWhatsAppCampaignDto {
  @IsString()
  @MinLength(1)
  name!: string;

  @IsString()
  templateId!: string;

  @IsOptional()
  @IsEnum(WhatsAppAudienceType)
  audience?: WhatsAppAudienceType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  customPhones?: string[];

  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  paymentLinkId?: string;
}

export class UpdateWhatsAppCampaignDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  templateId?: string;

  @IsOptional()
  @IsEnum(WhatsAppAudienceType)
  audience?: WhatsAppAudienceType;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  customPhones?: string[];

  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  paymentLinkId?: string;
}

export class QueryConversionsDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsString()
  campaignId?: string;
}

export class MetaVerifyQueryDto {
  @IsOptional()
  @IsString()
  'hub.mode'?: string;

  @IsOptional()
  @IsString()
  'hub.verify_token'?: string;

  @IsOptional()
  @IsString()
  'hub.challenge'?: string;
}
