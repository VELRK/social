import { PrismaClient } from '@prisma/client';
import { MODULE_CATALOG } from './module-catalog';

export async function syncModuleCatalog(prisma: PrismaClient) {
  const codeToId = new Map<string, string>();

  for (const mod of MODULE_CATALOG) {
    const parentId = mod.parentCode ? codeToId.get(mod.parentCode) : undefined;
    const row = await prisma.accessModule.upsert({
      where: { code: mod.code },
      update: {
        name: mod.name,
        description: mod.description,
        icon: mod.icon,
        route: mod.route,
        parentId: parentId ?? null,
        sortOrder: mod.sortOrder,
        scope: mod.scope,
        isActive: true,
      },
      create: {
        code: mod.code,
        name: mod.name,
        description: mod.description,
        icon: mod.icon,
        route: mod.route,
        parentId: parentId ?? null,
        sortOrder: mod.sortOrder,
        scope: mod.scope,
        isActive: true,
      },
    });
    codeToId.set(mod.code, row.id);

    for (const [index, action] of mod.actions.entries()) {
      const actionRow = await prisma.moduleAction.upsert({
        where: { moduleId_code: { moduleId: row.id, code: action.code } },
        update: { name: action.name, sortOrder: index },
        create: {
          moduleId: row.id,
          code: action.code,
          name: action.name,
          sortOrder: index,
        },
      });

      const permCode = `${mod.code}.${action.code}`;
      await prisma.permission.upsert({
        where: { code: permCode },
        update: { name: `${mod.name} ${action.name}`, moduleId: row.id, actionId: actionRow.id },
        create: {
          code: permCode,
          name: `${mod.name} ${action.name}`,
          moduleId: row.id,
          actionId: actionRow.id,
        },
      });
    }
  }

  const permissions = await prisma.permission.findMany({ include: { module: true } });
  const systemRoles = await prisma.role.findMany({
    where: { isSystem: true, code: { in: ['SAAS_OWNER', 'BUSINESS_OWNER', 'BUSINESS_ADMIN'] } },
  });
  for (const role of systemRoles) {
    const existing = await prisma.rolePermission.findMany({
      where: { roleId: role.id },
      select: { permissionId: true },
    });
    const have = new Set(existing.map((row) => row.permissionId));
    const missing = permissions.filter((permission) => {
      if (have.has(permission.id)) return false;
      if (role.code === 'SAAS_OWNER') return true;
      if (permission.module.scope === 'PLATFORM') return false;
      if (role.code === 'BUSINESS_ADMIN' && ['roles.delete', 'users.delete'].includes(permission.code)) return false;
      return true;
    });
    if (missing.length) {
      await prisma.rolePermission.createMany({
        data: missing.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
        skipDuplicates: true,
      });
    }
  }
}
