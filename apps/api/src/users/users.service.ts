import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MembershipStatus, Prisma, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { EntitlementsService } from '../billing/entitlements.service';
import { AuthUser } from '../auth/auth.types';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';

const PUBLIC_USER = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  status: true,
  isPlatformUser: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async list(actor: AuthUser, query: QueryUsersDto) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      memberships: { some: { tenantId: actor.tenantId } },
    };
    if (query.search) {
      where.OR = [
        { email: { contains: query.search } },
        { firstName: { contains: query.search } },
        { lastName: { contains: query.search } },
        { phone: { contains: query.search } },
      ];
    }
    if (query.status) {
      where.status = query.status;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          ...PUBLIC_USER,
          userRoles: {
            where: { tenantId: actor.tenantId },
            include: { role: { select: { id: true, code: true, name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: query.page, pageSize: query.pageSize };
  }

  async findOne(actor: AuthUser, id: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
        memberships: { some: { tenantId: actor.tenantId } },
      },
      select: {
        ...PUBLIC_USER,
        userRoles: {
          where: { tenantId: actor.tenantId },
          include: { role: { select: { id: true, code: true, name: true } } },
        },
      },
    });
    if (!user) {
      throw new NotFoundException({ message: 'User not found', error_code: 'NOT_FOUND' });
    }
    return user;
  }

  async create(actor: AuthUser, dto: CreateUserDto) {
    if (!actor.isPlatformTenant) await this.entitlements.assertLimit(actor.tenantId, 'users');
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing && !existing.deletedAt) {
      const already = await this.prisma.userTenant.findUnique({
        where: { userId_tenantId: { userId: existing.id, tenantId: actor.tenantId } },
      });
      if (already) {
        throw new ConflictException({ message: 'User already exists in this business', error_code: 'CONFLICT' });
      }
    }

    const password = dto.password ?? this.auth.randomPassword();
    const passwordHash = await argon2.hash(password);

    const roles = await this.prisma.role.findMany({
      where: { id: { in: dto.roleIds }, tenantId: actor.tenantId, deletedAt: null },
    });
    if (roles.length !== dto.roleIds.length) {
      throw new BadRequestException({
        message: 'One or more roles do not belong to this business',
        error_code: 'VALIDATION_ERROR',
      });
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const created =
        existing && existing.deletedAt === null
          ? existing
          : await tx.user.create({
              data: {
                email,
                passwordHash,
                firstName: dto.firstName,
                lastName: dto.lastName,
                phone: dto.phone,
                status: dto.status ?? UserStatus.ACTIVE,
                isPlatformUser: actor.isPlatformTenant,
                emailVerifiedAt: new Date(),
              },
            });

      await tx.userTenant.upsert({
        where: { userId_tenantId: { userId: created.id, tenantId: actor.tenantId } },
        update: { status: MembershipStatus.ACTIVE },
        create: {
          userId: created.id,
          tenantId: actor.tenantId,
          status: MembershipStatus.ACTIVE,
          isOwner: false,
        },
      });

      await tx.userRole.deleteMany({ where: { userId: created.id, tenantId: actor.tenantId } });
      await tx.userRole.createMany({
        data: dto.roleIds.map((roleId) => ({
          userId: created.id,
          roleId,
          tenantId: actor.tenantId,
        })),
      });
      return created;
    });

    await this.audit.record({
      action: 'USER_CREATED',
      module: 'users',
      entityType: 'User',
      entityId: user.id,
      tenantId: actor.tenantId,
      newValues: { email, roleIds: dto.roleIds },
    });

    return this.findOne(actor, user.id);
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    const current = await this.findOne(actor, id);
    const data: Prisma.UserUpdateInput = {};
    if (dto.firstName) data.firstName = dto.firstName;
    if (dto.lastName) data.lastName = dto.lastName;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.status) data.status = dto.status;

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length) {
        await tx.user.update({ where: { id }, data });
      }
      if (dto.roleIds) {
        const roles = await tx.role.findMany({
          where: { id: { in: dto.roleIds }, tenantId: actor.tenantId, deletedAt: null },
        });
        if (roles.length !== dto.roleIds.length) {
          throw new BadRequestException({
            message: 'One or more roles do not belong to this business',
            error_code: 'VALIDATION_ERROR',
          });
        }
        await tx.userRole.deleteMany({ where: { userId: id, tenantId: actor.tenantId } });
        await tx.userRole.createMany({
          data: dto.roleIds.map((roleId) => ({
            userId: id,
            roleId,
            tenantId: actor.tenantId,
          })),
        });
      }
    });

    await this.audit.record({
      action: dto.roleIds ? 'USER_ROLE_CHANGED' : 'USER_UPDATED',
      module: 'users',
      entityType: 'User',
      entityId: id,
      tenantId: actor.tenantId,
      oldValues: current,
      newValues: dto as object,
    });
    return this.findOne(actor, id);
  }

  async setStatus(actor: AuthUser, id: string, status: UserStatus) {
    await this.findOne(actor, id);
    if (id === actor.userId) {
      throw new BadRequestException({ message: 'You cannot change your own status', error_code: 'VALIDATION_ERROR' });
    }
    await this.prisma.user.update({ where: { id }, data: { status } });
    await this.audit.record({
      action: status === UserStatus.ACTIVE ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      module: 'users',
      entityType: 'User',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: { status },
    });
    return this.findOne(actor, id);
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    if (id === actor.userId) {
      throw new BadRequestException({ message: 'You cannot delete yourself', error_code: 'VALIDATION_ERROR' });
    }
    await this.prisma.$transaction([
      this.prisma.userTenant.updateMany({
        where: { userId: id, tenantId: actor.tenantId },
        data: { status: MembershipStatus.SUSPENDED },
      }),
      this.prisma.user.update({
        where: { id },
        data: { deletedAt: new Date(), status: UserStatus.INACTIVE },
      }),
    ]);
    await this.audit.record({
      action: 'USER_DELETED',
      module: 'users',
      entityType: 'User',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }
}
