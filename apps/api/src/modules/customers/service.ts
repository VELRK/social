import { randomUUID } from "node:crypto";
import type { CreateCustomerInput, UpdateCustomerInput } from "@ai-business-saas/validation";
import type { ChannelType } from "@ai-business-saas/shared-types";
import { CustomerRepository } from "./repository.js";
import { AppError } from "../../shared/utils.js";

const repo = new CustomerRepository();

export class CustomerService {
  async list(tenantId: string, opts: { q?: string; status?: string; page: number; limit: number }) {
    const { items, total } = await repo.search(tenantId, opts);
    return {
      items,
      meta: {
        page: opts.page,
        limit: opts.limit,
        total,
        totalPages: Math.ceil(total / opts.limit),
      },
    };
  }

  async get(tenantId: string, customerId: string) {
    const customer = await repo.findById(tenantId, customerId);
    if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);

    const identities = await repo.getIdentities(tenantId, customerId);
    return { ...customer, identities };
  }

  async create(tenantId: string, input: CreateCustomerInput) {
    const id = randomUUID();

    if (input.identity) {
      const existing = await repo.findByIdentity(
        tenantId,
        input.identity.channel,
        input.identity.externalId
      );
      if (existing) {
        throw new AppError("IDENTITY_EXISTS", "Customer identity already linked", 409);
      }
    }

    const customer = await repo.create(tenantId, { id, ...input });
    if (!customer) throw new AppError("CREATE_FAILED", "Failed to create customer", 500);

    if (input.identity) {
      await repo.addIdentity(tenantId, {
        id: randomUUID(),
        customerId: id,
        channel: input.identity.channel,
        externalId: input.identity.externalId,
        displayName: input.identity.displayName,
      });
    }

    return this.get(tenantId, id);
  }

  async update(tenantId: string, customerId: string, input: UpdateCustomerInput) {
    const existing = await repo.findById(tenantId, customerId);
    if (!existing) throw new AppError("NOT_FOUND", "Customer not found", 404);

    const updated = await repo.update(tenantId, customerId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Customer not found", 404);
    return this.get(tenantId, customerId);
  }

  async addIdentity(
    tenantId: string,
    customerId: string,
    input: { channel: ChannelType; externalId: string; displayName?: string }
  ) {
    const customer = await repo.findById(tenantId, customerId);
    if (!customer) throw new AppError("NOT_FOUND", "Customer not found", 404);

    const existing = await repo.findByIdentity(tenantId, input.channel, input.externalId);
    if (existing && existing.id !== customerId) {
      throw new AppError("IDENTITY_EXISTS", "Identity already linked to another customer", 409);
    }
    if (existing && existing.id === customerId) {
      return this.get(tenantId, customerId);
    }

    await repo.addIdentity(tenantId, {
      id: randomUUID(),
      customerId,
      channel: input.channel,
      externalId: input.externalId,
      displayName: input.displayName,
    });

    return this.get(tenantId, customerId);
  }
}
