import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { loadConfig } from "@ai-business-saas/config";
import { withTransaction } from "@ai-business-saas/database";
import type { SignupInput, LoginInput } from "@ai-business-saas/validation";
import {
  AuthRepository,
  TenantRepository,
  UserRepository,
  RoleRepository,
} from "./repository.js";
import { AppError, slugify, DEFAULT_CAPABILITIES } from "../../shared/utils.js";

const authRepo = new AuthRepository();
const tenantRepo = new TenantRepository();
const userRepo = new UserRepository();
const roleRepo = new RoleRepository();

export class AuthService {
  async signup(input: SignupInput) {
    const existingUser = await authRepo.findUserByEmailGlobal(input.email);
    if (existingUser) {
      throw new AppError("EMAIL_EXISTS", "An account with this email already exists", 409);
    }

    let slug = slugify(input.businessName);
    const existingTenant = await tenantRepo.findBySlug(slug);
    if (existingTenant) {
      slug = `${slug}-${randomUUID().slice(0, 8)}`;
    }

    const tenantId = randomUUID();
    const userId = randomUUID();
    const profileId = randomUUID();
    const passwordHash = await bcrypt.hash(input.password, 12);
    const capabilities = DEFAULT_CAPABILITIES[input.businessType] ?? DEFAULT_CAPABILITIES.other!;

    const result = await withTransaction(async (conn) => {
      const tenant = await tenantRepo.create(
        { id: tenantId, name: input.businessName, slug },
        conn
      );

      await tenantRepo.createBusinessProfile(
        {
          id: profileId,
          tenantId,
          businessType: input.businessType,
          displayName: input.businessName,
        },
        conn
      );

      await tenantRepo.setCapabilities(tenantId, capabilities, conn);

      const ownerRole = await roleRepo.createOwnerRole(tenantId, conn);

      await userRepo.create(
        {
          id: userId,
          tenantId,
          email: input.email,
          passwordHash,
          firstName: input.firstName,
          lastName: input.lastName,
        },
        conn
      );

      await userRepo.assignRoles(userId, [ownerRole.id], conn);

      return { tenant, ownerRole };
    });

    const token = await this.generateToken(userId, tenantId, input.email);

    const user = await userRepo.findById(tenantId, userId);

    return {
      token,
      user,
      tenant: result.tenant,
      capabilities,
    };
  }

  async login(input: LoginInput) {
    const userWithTenant = await authRepo.findUserByEmailGlobal(input.email);
    if (!userWithTenant) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid email or password", 401);
    }

    const valid = await bcrypt.compare(input.password, userWithTenant.passwordHash);
    if (!valid) {
      throw new AppError("INVALID_CREDENTIALS", "Invalid email or password", 401);
    }

    if (userWithTenant.status !== "active") {
      throw new AppError("ACCOUNT_INACTIVE", "Account is not active", 403);
    }

    const tenant = await tenantRepo.findById(userWithTenant.tenantId);
    if (!tenant || tenant.status !== "active") {
      throw new AppError("TENANT_INACTIVE", "Business account is not active", 403);
    }

    const token = await this.generateToken(
      userWithTenant.id,
      userWithTenant.tenantId,
      userWithTenant.email
    );

    const { passwordHash: _, ...user } = userWithTenant;
    const capabilities = await tenantRepo.getCapabilities(userWithTenant.tenantId);

    return { token, user, tenant, capabilities };
  }

  async me(userId: string, tenantId: string) {
    const [user, tenant, roles, permissions, capabilities] = await Promise.all([
      userRepo.findById(tenantId, userId),
      tenantRepo.findById(tenantId),
      authRepo.getUserRoles(userId),
      authRepo.getUserPermissions(userId),
      tenantRepo.getCapabilities(tenantId),
    ]);

    if (!user || !tenant) {
      throw new AppError("NOT_FOUND", "User or tenant not found", 404);
    }

    return { user, tenant, roles, permissions, capabilities };
  }

  private async generateToken(userId: string, tenantId: string, email: string) {
    const config = loadConfig();
    const [roles, permissions] = await Promise.all([
      authRepo.getUserRoles(userId),
      authRepo.getUserPermissions(userId),
    ]);

    return jwt.sign(
      { sub: userId, tenantId, email, roles, permissions },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn as jwt.SignOptions["expiresIn"] }
    );
  }
}

export class TenantService {
  private repo = new TenantRepository();

  async get(tenantId: string) {
    const tenant = await this.repo.findById(tenantId);
    if (!tenant) throw new AppError("NOT_FOUND", "Tenant not found", 404);

    const capabilities = await this.repo.getCapabilities(tenantId);
    return { ...tenant, capabilities };
  }

  async update(tenantId: string, data: { name?: string; status?: "active" | "suspended" | "pending" }) {
    const tenant = await this.repo.update(tenantId, data);
    if (!tenant) throw new AppError("NOT_FOUND", "Tenant not found", 404);
    return tenant;
  }
}

export class UserService {
  private repo = new UserRepository();
  private roleRepo = new RoleRepository();

  async list(tenantId: string, page: number, limit: number) {
    const { items, total } = await this.repo.list(tenantId, page, limit);
    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async get(tenantId: string, userId: string) {
    const user = await this.repo.findById(tenantId, userId);
    if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
    return user;
  }

  async create(tenantId: string, input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    roleIds?: string[];
  }) {
    const existing = await authRepo.findUserByEmail(tenantId, input.email);
    if (existing) {
      throw new AppError("EMAIL_EXISTS", "User with this email already exists", 409);
    }

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await this.repo.create({
      id: userId,
      tenantId,
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
    });

    if (input.roleIds?.length) {
      await this.repo.assignRoles(userId, input.roleIds);
    }

    return user;
  }
}

export class RoleService {
  private repo = new RoleRepository();

  async list(tenantId: string) {
    return this.repo.list(tenantId);
  }

  async create(tenantId: string, input: { name: string; description?: string; permissionIds?: string[] }) {
    const roleId = randomUUID();
    const role = await this.repo.create({
      id: roleId,
      tenantId,
      name: input.name,
      description: input.description,
    });

    if (input.permissionIds?.length) {
      await this.repo.assignPermissions(roleId, input.permissionIds);
    }

    return role;
  }

  async listPermissions() {
    return this.repo.listPermissions();
  }
}
