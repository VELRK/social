import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";
import { randomUUID } from "node:crypto";

const email = "admin@demo.com";
const password = "Demo1234";
const tenantId = randomUUID();
const userId = randomUUID();
const profileId = randomUUID();
const roleId = randomUUID();
const hash = await bcrypt.hash(password, 12);

const conn = await mysql.createConnection({
  host: "127.0.0.1",
  user: "root",
  password: "",
  database: "ai_business_saas",
});

try {
  await conn.beginTransaction();

  await conn.execute(
    "INSERT INTO tenants (id, name, slug, status) VALUES (?, ?, ?, 'active')",
    [tenantId, "Demo Store", "demo-store"]
  );
  await conn.execute(
    "INSERT INTO business_profiles (id, tenant_id, business_type, display_name) VALUES (?, ?, ?, ?)",
    [profileId, tenantId, "retail", "Demo Store"]
  );

  for (const capability of ["crm", "commerce", "ai", "channels"]) {
    await conn.execute(
      "INSERT INTO business_capabilities (id, tenant_id, capability, enabled) VALUES (?, ?, ?, TRUE)",
      [randomUUID(), tenantId, capability]
    );
  }

  await conn.execute(
    "INSERT INTO roles (id, tenant_id, name, description, is_system) VALUES (?, ?, ?, ?, TRUE)",
    [roleId, tenantId, "Owner", "Full access to all tenant resources"]
  );

  const [permissions] = await conn.query("SELECT id FROM permissions");
  for (const row of permissions) {
    await conn.execute("INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)", [
      roleId,
      row.id,
    ]);
  }

  await conn.execute(
    `INSERT INTO tenant_users
      (id, tenant_id, email, password_hash, first_name, last_name, status)
     VALUES (?, ?, ?, ?, ?, ?, 'active')`,
    [userId, tenantId, email, hash, "Demo", "Admin"]
  );
  await conn.execute("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", [userId, roleId]);

  await conn.commit();
  console.log(JSON.stringify({ email, password, loginUrl: "http://localhost:3000/login" }));
} catch (error) {
  await conn.rollback();
  console.error(error);
  process.exit(1);
} finally {
  await conn.end();
}
