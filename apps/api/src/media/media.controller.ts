import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { MediaOwnerType } from '@prisma/client';
import { memoryStorage } from 'multer';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUrl, IsUUID } from 'class-validator';
import { MediaService } from './media.service';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';

class MediaQueryDto {
  @IsEnum(MediaOwnerType)
  ownerType!: MediaOwnerType;

  @IsUUID()
  ownerId!: string;
}

class UploadMetaDto {
  @IsEnum(MediaOwnerType)
  ownerType!: MediaOwnerType;

  @IsUUID()
  ownerId!: string;

  @IsOptional()
  @IsString()
  alt?: string;

  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  isPrimary?: boolean;
}

class LinkMediaDto {
  @IsEnum(MediaOwnerType)
  ownerType!: MediaOwnerType;

  @IsUUID()
  ownerId!: string;

  @IsUrl({ require_tld: false })
  url!: string;

  @IsOptional()
  @IsString()
  alt?: string;
}

@Controller('media')
@ApiTags('media')
@ApiBearerAuth()
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get()
  @RequirePermission('products.view')
  async list(@CurrentUser() user: AuthUser, @Query() query: MediaQueryDto) {
    return ApiResponse.ok(await this.media.list(user, query.ownerType, query.ownerId));
  }

  @Post()
  @RequirePermission('products.update')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadMetaDto,
  ) {
    return ApiResponse.ok(
      await this.media.upload(user, file, {
        ownerType: body.ownerType,
        ownerId: body.ownerId,
        alt: body.alt,
        isPrimary: body.isPrimary,
      }),
      'File uploaded',
    );
  }

  @Post('link')
  @RequirePermission('products.update')
  async link(@CurrentUser() user: AuthUser, @Body() body: LinkMediaDto) {
    return ApiResponse.ok(await this.media.link(user, body), 'Video added');
  }

  @Patch(':id/primary')
  @RequirePermission('products.update')
  async primary(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.media.setPrimary(user, id), 'Main image updated');
  }

  @Delete(':id')
  @RequirePermission('products.update')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return ApiResponse.ok(await this.media.remove(user, id), 'Media deleted');
  }
}
