import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { MembershipStatus, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../audit/audit.service';
import { LOCK_MINUTES, MAX_LOGIN_ATTEMPTS } from '../common/constants';
import { AuthUser } from './auth.types';

type TokenPair = {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  async login(
    email: string,
    password: string,
    tenantSlug: string | undefined,
    meta: { ip?: string; userAgent?: string },
  ) {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: normalized, deletedAt: null },
    });

    if (!user) {
      await this.recordAttempt(normalized, false, 'NOT_FOUND', meta.ip);
      throw new UnauthorizedException({
        message: 'Invalid email or password',
        error_code: 'INVALID_CREDENTIALS',
      });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.recordAttempt(normalized, false, 'LOCKED', meta.ip);
      throw new UnauthorizedException({
        message: 'Account is temporarily locked. Try again later.',
        error_code: 'ACCOUNT_LOCKED',
      });
    }

    if (user.status === UserStatus.INACTIVE || user.status === UserStatus.LOCKED) {
      await this.recordAttempt(normalized, false, 'INACTIVE', meta.ip);
      throw new UnauthorizedException({
        message: 'Account is not active',
        error_code: 'ACCOUNT_INACTIVE',
      });
    }

    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) {
      const failed = user.failedLoginCount + 1;
      const lock =
        failed >= MAX_LOGIN_ATTEMPTS
          ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000)
          : null;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: failed,
          lockedUntil: lock,
          status: lock ? UserStatus.LOCKED : user.status,
        },
      });
      await this.recordAttempt(normalized, false, 'BAD_PASSWORD', meta.ip);
      throw new UnauthorizedException({
        message: 'Invalid email or password',
        error_code: 'INVALID_CREDENTIALS',
      });
    }

    const memberships = await this.prisma.userTenant.findMany({
      where: { userId: user.id, status: MembershipStatus.ACTIVE },
      include: { tenant: true },
    });
    const active = memberships.filter((m) => !m.tenant.deletedAt && m.tenant.status === 'ACTIVE');

    if (!active.length) {
      throw new ForbiddenException({
        message: 'No active business membership found',
        error_code: 'NO_TENANT',
      });
    }

    if (!tenantSlug && active.length > 1) {
      return {
        requiresTenantSelection: true,
        tenants: active.map((m) => ({
          id: m.tenant.id,
          name: m.tenant.name,
          slug: m.tenant.slug,
          isPlatform: m.tenant.isPlatform,
        })),
      };
    }

    const selected =
      (tenantSlug
        ? active.find((m) => m.tenant.slug === tenantSlug || m.tenant.id === tenantSlug)
        : active[0]) ?? null;

    if (!selected) {
      throw new ForbiddenException({
        message: 'You do not belong to this business',
        error_code: 'TENANT_FORBIDDEN',
      });
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        status: UserStatus.ACTIVE,
      },
    });
    await this.recordAttempt(normalized, true, 'OK', meta.ip);
    await this.audit.record({
      action: 'USER_LOGIN',
      module: 'auth',
      entityType: 'User',
      entityId: user.id,
      tenantId: selected.tenantId,
      userId: user.id,
    });

    const tokens = await this.issueTokens(user.id, selected.tenantId, meta);
    const session = await this.buildSession(user.id, selected.tenantId);
    return { requiresTenantSelection: false, tokens, session };
  }

  async refresh(refreshToken: string, meta: { ip?: string; userAgent?: string }) {
    const hash = this.hashToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      if (stored?.familyId) {
        await this.prisma.refreshToken.updateMany({
          where: { familyId: stored.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      throw new UnauthorizedException({
        message: 'Session expired',
        error_code: 'UNAUTHORIZED',
      });
    }

    let payload: { sub: string; tenantId: string; familyId: string };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        message: 'Session expired',
        error_code: 'UNAUTHORIZED',
      });
    }

    const tokens = await this.issueTokens(payload.sub, payload.tenantId, meta, payload.familyId);
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: tokens.refreshToken.slice(-12) },
    });
    const session = await this.buildSession(payload.sub, payload.tenantId);
    return { tokens, session };
  }

  async logout(refreshToken: string | undefined, userId: string, tenantId: string) {
    if (refreshToken) {
      const hash = this.hashToken(refreshToken);
      const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
      if (stored) {
        await this.prisma.refreshToken.updateMany({
          where: { familyId: stored.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
    await this.audit.record({
      action: 'USER_LOGOUT',
      module: 'auth',
      entityType: 'User',
      entityId: userId,
      tenantId,
      userId,
    });
  }

  async switchTenant(userId: string, tenantId: string, meta: { ip?: string; userAgent?: string }) {
    const membership = await this.prisma.userTenant.findFirst({
      where: {
        userId,
        tenantId,
        status: MembershipStatus.ACTIVE,
        tenant: { deletedAt: null, status: 'ACTIVE' },
      },
    });
    if (!membership) {
      throw new ForbiddenException({
        message: 'You do not belong to this business',
        error_code: 'TENANT_FORBIDDEN',
      });
    }
    const tokens = await this.issueTokens(userId, tenantId, meta);
    const session = await this.buildSession(userId, tenantId);
    return { tokens, session };
  }

  async buildAuthUser(userId: string, tenantId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, status: UserStatus.ACTIVE },
    });
    if (!user) {
      throw new UnauthorizedException({ message: 'Session expired', error_code: 'UNAUTHORIZED' });
    }
    const membership = await this.prisma.userTenant.findFirst({
      where: { userId, tenantId, status: MembershipStatus.ACTIVE },
      include: { tenant: true },
    });
    if (!membership || membership.tenant.deletedAt || membership.tenant.status !== 'ACTIVE') {
      throw new ForbiddenException({
        message: 'You do not belong to this business',
        error_code: 'TENANT_FORBIDDEN',
      });
    }
    const permissions = await this.rbac.getEffectivePermissions(userId, tenantId);
    const roleCodes = await this.rbac.getRoleCodes(userId, tenantId);
    return {
      userId: user.id,
      tenantId,
      email: user.email,
      isPlatformUser: user.isPlatformUser,
      isPlatformTenant: membership.tenant.isPlatform,
      permissions,
      roleCodes,
    };
  }

  async buildSession(userId: string, tenantId: string) {
    const authUser = await this.buildAuthUser(userId, tenantId);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const tenant = await this.prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } });
    const memberships = await this.prisma.userTenant.findMany({
      where: { userId, status: MembershipStatus.ACTIVE, tenant: { deletedAt: null } },
      include: { tenant: true },
    });
    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isPlatformUser: user.isPlatformUser,
      },
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        isPlatform: tenant.isPlatform,
        currency: tenant.currency,
        timezone: tenant.timezone,
        locale: tenant.locale,
      },
      permissions: authUser.permissions,
      roles: authUser.roleCodes,
      memberships: memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        slug: m.tenant.slug,
        isPlatform: m.tenant.isPlatform,
      })),
    };
  }

  private async issueTokens(
    userId: string,
    tenantId: string,
    meta: { ip?: string; userAgent?: string },
    familyId: string = randomUUID(),
  ): Promise<TokenPair> {
    const accessToken = await this.jwt.signAsync(
      { sub: userId, tenantId },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: 15 * 60,
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, tenantId, familyId, typ: 'refresh' },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: 7 * 24 * 60 * 60,
      },
    );
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        ipAddress: meta.ip,
        userAgent: meta.userAgent?.slice(0, 512),
      },
    });
    return { accessToken, refreshToken, expiresIn: '15m' };
  }

  async establishSession(userId: string, tenantId: string, meta: { ip?: string; userAgent?: string }) {
    const tokens = await this.issueTokens(userId, tenantId, meta);
    const session = await this.buildSession(userId, tenantId);
    return { tokens, session };
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private recordAttempt(email: string, success: boolean, reason: string, ip?: string) {
    return this.prisma.loginAttempt.create({
      data: { email, success, reason, ipAddress: ip },
    });
  }

  randomPassword() {
    return randomBytes(12).toString('base64url') + 'A1!';
  }
}
