import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../auth/auth.types';
import {
  CreateCustomerDto,
  CustomerAddressDto,
  QueryCustomersDto,
  UpdateCustomerDto,
  WishlistDto,
} from './dto/customer.dto';
import { invalid, notFound } from '../common/http/errors';
import { generateCode } from '../common/utils/slug';
import { money } from '../common/utils/money';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthUser, query: QueryCustomersDto) {
    const where: Prisma.CustomerWhereInput = { tenantId: actor.tenantId, deletedAt: null };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { email: { contains: query.search } },
        { phone: { contains: query.search } },
        { customerCode: { contains: query.search } },
      ];
    }
    if (query.status) where.status = query.status;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: { _count: { select: { orders: true } } },
      }),
      this.prisma.customer.count({ where }),
    ]);
    return {
      items: items.map((row) => this.serialize(row)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findOne(actor: AuthUser, id: string) {
    const row = await this.prisma.customer.findFirst({
      where: { id, tenantId: actor.tenantId, deletedAt: null },
      include: {
        addresses: { orderBy: { createdAt: 'desc' } },
        wishlist: {
          include: { product: { select: { id: true, name: true } }, variant: { select: { id: true, sku: true } } },
        },
        _count: { select: { orders: true } },
      },
    });
    if (!row) notFound('Customer not found');
    return this.serialize(row);
  }

  async create(actor: AuthUser, dto: CreateCustomerDto) {
    const customerCode = await this.uniqueCode(actor.tenantId, dto.customerCode);
    const row = await this.prisma.customer.create({
      data: {
        tenantId: actor.tenantId,
        customerCode,
        name: dto.name.trim(),
        email: dto.email?.trim().toLowerCase(),
        phone: dto.phone,
        notes: dto.notes,
        groupName: dto.groupName,
        status: dto.status ?? 'ACTIVE',
      },
    });
    await this.audit.record({
      action: 'CUSTOMER_CREATED',
      module: 'customers',
      entityType: 'Customer',
      entityId: row.id,
      tenantId: actor.tenantId,
      newValues: { name: row.name, customerCode },
    });
    return this.findOne(actor, row.id);
  }

  async update(actor: AuthUser, id: string, dto: UpdateCustomerDto) {
    await this.findOne(actor, id);
    await this.prisma.customer.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        email: dto.email?.trim().toLowerCase(),
        phone: dto.phone,
        notes: dto.notes,
        groupName: dto.groupName,
        status: dto.status,
      },
    });
    await this.audit.record({
      action: 'CUSTOMER_UPDATED',
      module: 'customers',
      entityType: 'Customer',
      entityId: id,
      tenantId: actor.tenantId,
      newValues: dto as object,
    });
    return this.findOne(actor, id);
  }

  async remove(actor: AuthUser, id: string) {
    await this.findOne(actor, id);
    const orders = await this.prisma.order.count({ where: { customerId: id, tenantId: actor.tenantId } });
    if (orders) invalid('Customer has orders and cannot be deleted');
    await this.prisma.customer.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'INACTIVE' },
    });
    await this.audit.record({
      action: 'CUSTOMER_DELETED',
      module: 'customers',
      entityType: 'Customer',
      entityId: id,
      tenantId: actor.tenantId,
    });
    return { id };
  }

  async addAddress(actor: AuthUser, customerId: string, dto: CustomerAddressDto) {
    await this.findOne(actor, customerId);
    const row = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefaultShipping) {
        await tx.customerAddress.updateMany({
          where: { customerId, tenantId: actor.tenantId },
          data: { isDefaultShipping: false },
        });
      }
      if (dto.isDefaultBilling) {
        await tx.customerAddress.updateMany({
          where: { customerId, tenantId: actor.tenantId },
          data: { isDefaultBilling: false },
        });
      }
      return tx.customerAddress.create({
        data: {
          tenantId: actor.tenantId,
          customerId,
          label: dto.label ?? 'Home',
          name: dto.name,
          phone: dto.phone,
          line1: dto.line1,
          line2: dto.line2,
          city: dto.city,
          state: dto.state,
          postalCode: dto.postalCode,
          country: dto.country ?? 'IN',
          isDefaultShipping: dto.isDefaultShipping ?? false,
          isDefaultBilling: dto.isDefaultBilling ?? false,
        },
      });
    });
    return row;
  }

  async removeAddress(actor: AuthUser, customerId: string, addressId: string) {
    const row = await this.prisma.customerAddress.findFirst({
      where: { id: addressId, customerId, tenantId: actor.tenantId },
    });
    if (!row) notFound('Address not found');
    await this.prisma.customerAddress.delete({ where: { id: addressId } });
    return { id: addressId };
  }

  async addWishlist(actor: AuthUser, customerId: string, dto: WishlistDto) {
    await this.findOne(actor, customerId);
    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, tenantId: actor.tenantId, deletedAt: null },
    });
    if (!product) notFound('Product not found');
    if (dto.variantId) {
      const variant = await this.prisma.productVariant.findFirst({
        where: { id: dto.variantId, tenantId: actor.tenantId, deletedAt: null },
      });
      if (!variant) notFound('Variant not found');
    }
    return this.prisma.wishlistItem.upsert({
      where: { customerId_productId: { customerId, productId: dto.productId } },
      update: { variantId: dto.variantId },
      create: {
        tenantId: actor.tenantId,
        customerId,
        productId: dto.productId,
        variantId: dto.variantId,
      },
    });
  }

  async removeWishlist(actor: AuthUser, customerId: string, productId: string) {
    await this.findOne(actor, customerId);
    await this.prisma.wishlistItem.deleteMany({
      where: { customerId, productId, tenantId: actor.tenantId },
    });
    return { productId };
  }

  private async uniqueCode(tenantId: string, provided?: string): Promise<string> {
    const code = provided?.trim() || generateCode('CUS');
    const exists = await this.prisma.customer.findFirst({
      where: { tenantId, customerCode: code, deletedAt: null },
    });
    if (exists) {
      if (provided) invalid('Customer code already exists');
      return this.uniqueCode(tenantId);
    }
    return code;
  }

  private serialize(row: {
    totalPurchases: Prisma.Decimal;
    outstandingBalance: Prisma.Decimal;
    [key: string]: unknown;
  }) {
    return {
      ...row,
      totalPurchases: money(row.totalPurchases),
      outstandingBalance: money(row.outstandingBalance),
    };
  }
}
