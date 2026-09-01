import { Body, Controller, Get, Post, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RefreshDto, SwitchTenantDto } from './dto/auth.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from './auth.types';
import { ApiResponse } from '../common/http/api-response';
import { REFRESH_COOKIE } from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  @Public()
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(dto.email, dto.password, dto.tenantSlug, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    if ('tokens' in result && result.tokens) {
      this.setRefreshCookie(res, result.tokens.refreshToken);
    }
    return ApiResponse.ok(result, result.requiresTenantSelection ? 'Select a business' : 'Logged in');
  }

  @Public()
  @Post('refresh')
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = dto.refreshToken ?? (req.cookies?.[REFRESH_COOKIE] as string | undefined);
    const result = await this.auth.refresh(token ?? '', {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.tokens.refreshToken);
    return ApiResponse.ok(result, 'Session refreshed');
  }

  @ApiBearerAuth()
  @Post('logout')
  async logout(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: AuthUser,
  ) {
    const token = dto.refreshToken ?? (req.cookies?.[REFRESH_COOKIE] as string | undefined);
    await this.auth.logout(token, user.userId, user.tenantId);
    res.clearCookie(REFRESH_COOKIE, { path: '/' });
    return ApiResponse.ok(null, 'Logged out');
  }

  @ApiBearerAuth()
  @Post('switch-tenant')
  async switchTenant(
    @Body() dto: SwitchTenantDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user: AuthUser,
  ) {
    const result = await this.auth.switchTenant(user.userId, dto.tenantId, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
    this.setRefreshCookie(res, result.tokens.refreshToken);
    return ApiResponse.ok(result, 'Business switched');
  }

  @ApiBearerAuth()
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const session = await this.auth.buildSession(user.userId, user.tenantId);
    return ApiResponse.ok(session);
  }

  @ApiBearerAuth()
  @Get('navigation')
  async navigation(@CurrentUser() user: AuthUser) {
    const modules = await this.prisma.accessModule.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { sortOrder: 'asc' },
      include: { children: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } },
    });

    const allowed = (code: string) => user.permissions.includes(`${code}.view`);
    const inScope = (scope: string) =>
      scope === 'BOTH' || (user.isPlatformTenant ? scope !== 'TENANT' : scope !== 'PLATFORM');

    const tree = modules
      .filter((m) => m.route && allowed(m.code) && inScope(m.scope))
      .map((m) => ({
        id: m.id,
        code: m.code,
        name: m.name,
        icon: m.icon,
        route: m.route,
        children: m.children
          .filter((c) => c.route && allowed(c.code) && inScope(c.scope))
          .map((c) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            icon: c.icon,
            route: c.route,
          })),
      }));

    return ApiResponse.ok(tree);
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
