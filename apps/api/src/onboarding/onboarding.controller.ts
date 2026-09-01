import { Body, Controller, Get, Post, Put, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { OnboardingService } from './onboarding.service';
import { ConfigureStoreDto, RegisterBusinessDto } from './dto/onboarding.dto';
import { Public } from '../common/decorators/public.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ApiResponse } from '../common/http/api-response';
import { REFRESH_COOKIE } from '../common/constants';
import { ConfigService } from '@nestjs/config';

@ApiTags('onboarding')
@Controller('onboarding')
export class OnboardingController {
  constructor(
    private readonly onboarding: OnboardingService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('register')
  async register(
    @Body() dto: RegisterBusinessDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.onboarding.register(dto, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.tokens.refreshToken);
    return ApiResponse.ok(result, 'Business created');
  }

  @Get('status')
  @ApiBearerAuth()
  @RequirePermission('onboarding.view')
  async status(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok(await this.onboarding.status(user));
  }

  @Put('store')
  @ApiBearerAuth()
  @RequirePermission('onboarding.update')
  async store(@CurrentUser() user: AuthUser, @Body() dto: ConfigureStoreDto) {
    return ApiResponse.ok(await this.onboarding.configureStore(user, dto), 'Store configured');
  }

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('NODE_ENV') === 'production',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
}
