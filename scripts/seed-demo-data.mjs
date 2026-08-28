/**
 * Seeds rich demo data for admin@demo.com tenant.
 * Run: node scripts/seed-demo-data.mjs
 */
import mysql from "mysql2/promise";
import { randomUUID } from "node:crypto";

const conn = await mysql.createConnection({
  host: process.env.DATABASE_HOST ?? "127.0.0.1",
  user: process.env.DATABASE_USER ?? "root",
  password: process.env.DATABASE_PASSWORD ?? "",
  database: process.env.DATABASE_NAME ?? "ai_business_saas",
});

const [[userRow]] = await conn.query(
  "SELECT tenant_id FROM tenant_users WHERE email = 'admin@demo.com' LIMIT 1"
);
if (!userRow) {
  console.error("Run seed-demo-user.mjs first");
  process.exit(1);
}
const tenantId = userRow.tenant_id;

const [[{ cnt }]] = await conn.query(
  "SELECT COUNT(*) as cnt FROM products WHERE tenant_id = ? AND deleted_at IS NULL",
  [tenantId]
);
const skipMain = Number(cnt) >= 5;
if (skipMain) {
  console.log("Core demo data already present — seeding channels/workflows only");
}

const id = () => randomUUID();

async function tableExists(name) {
  const [rows] = await conn.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1",
    [name]
  );
  return rows.length > 0;
}

if (!skipMain) {

const categories = [
  { name: "Clothing", slug: "clothing" },
  { name: "Footwear", slug: "footwear" },
  { name: "Accessories", slug: "accessories" },
];
const catIds = {};
for (const c of categories) {
  const cid = id();
  catIds[c.slug] = cid;
  await conn.execute(
    "INSERT INTO product_categories (id, tenant_id, name, slug, sort_order) VALUES (?, ?, ?, ?, 0)",
    [cid, tenantId, c.name, c.slug]
  );
}

const products = [
  { name: "Classic Cotton Shirt", slug: "classic-cotton-shirt", cat: "clothing", price: 799, sku: "SHIRT-BLK-L" },
  { name: "Slim Fit Jeans", slug: "slim-fit-jeans", cat: "clothing", price: 1299, sku: "JEANS-BLU-32" },
  { name: "Summer Floral Dress", slug: "summer-floral-dress", cat: "clothing", price: 1499, sku: "DRESS-FLR-M" },
  { name: "Running Sneakers", slug: "running-sneakers", cat: "footwear", price: 2499, sku: "SHOE-RUN-9" },
  { name: "Leather Belt", slug: "leather-belt", cat: "accessories", price: 599, sku: "BELT-LTH-01" },
  { name: "Canvas Tote Bag", slug: "canvas-tote-bag", cat: "accessories", price: 449, sku: "BAG-CTN-01" },
  { name: "Wool Blend Blazer", slug: "wool-blend-blazer", cat: "clothing", price: 3299, sku: "BLZR-GRY-L" },
  { name: "Sports Cap", slug: "sports-cap", cat: "accessories", price: 349, sku: "CAP-SPT-01" },
];
const variantIds = [];
for (const p of products) {
  const pid = id();
  const vid = id();
  await conn.execute(
    `INSERT INTO products (id, tenant_id, category_id, name, slug, description, offering_type, base_price, currency, status)
     VALUES (?, ?, ?, ?, ?, ?, 'PRODUCT', ?, 'INR', 'active')`,
    [pid, tenantId, catIds[p.cat], p.name, p.slug, `${p.name} — premium quality for Demo Store`, p.price]
  );
  await conn.execute(
    `INSERT INTO product_variants (id, tenant_id, product_id, sku, name, price, currency, status)
     VALUES (?, ?, ?, ?, 'Standard', ?, 'INR', 'active')`,
    [vid, tenantId, pid, p.sku, p.price]
  );
  await conn.execute(
    "INSERT INTO inventory (id, tenant_id, variant_id, quantity, reserved_quantity, low_stock_threshold, track_inventory) VALUES (?, ?, ?, ?, 0, 5, TRUE)",
    [id(), tenantId, vid, 50 + Math.floor(Math.random() * 100)]
  );
  variantIds.push({ vid, pid, ...p });
}

const customers = [
  { first: "Priya", last: "Sharma", email: "priya@email.com", phone: "+919876543210" },
  { first: "Arjun", last: "Mehta", email: "arjun@email.com", phone: "+919876543211" },
  { first: "Kavya", last: "Reddy", email: "kavya@email.com", phone: "+919876543212" },
  { first: "Rahul", last: "Singh", email: "rahul@email.com", phone: "+919876543213" },
  { first: "Ananya", last: "Iyer", email: "ananya@email.com", phone: "+919876543214" },
  { first: "Vikram", last: "Patel", email: "vikram@email.com", phone: "+919876543215" },
  { first: "Sneha", last: "Gupta", email: "sneha@email.com", phone: "+919876543216" },
  { first: "Rohan", last: "Kapoor", email: "rohan@email.com", phone: "+919876543217" },
  { first: "Divya", last: "Nair", email: "divya@email.com", phone: "+919876543218" },
  { first: "Aditya", last: "Joshi", email: "aditya@email.com", phone: "+919876543219" },
];
const customerIds = [];
for (const c of customers) {
  const cid = id();
  customerIds.push(cid);
  await conn.execute(
    "INSERT INTO customers (id, tenant_id, first_name, last_name, email, phone, status) VALUES (?, ?, ?, ?, ?, ?, 'active')",
    [cid, tenantId, c.first, c.last, c.email, c.phone]
  );
}

const sources = [
  ["Instagram Comment", "INSTAGRAM_COMMENT"],
  ["Instagram DM", "INSTAGRAM_DM"],
  ["WhatsApp", "WHATSAPP"],
  ["Website", "WEBSITE"],
  ["Facebook Message", "FACEBOOK_MESSAGE"],
];
const sourceIds = {};
for (const [name, code] of sources) {
  const sid = id();
  sourceIds[code] = sid;
  await conn.execute(
    "INSERT IGNORE INTO lead_sources (id, tenant_id, name, code) VALUES (?, ?, ?, ?)",
    [sid, tenantId, name, code]
  ).catch(() => {});
  if (!sourceIds[code]) {
    const [[row]] = await conn.query("SELECT id FROM lead_sources WHERE tenant_id = ? AND code = ?", [tenantId, code]);
    if (row) sourceIds[code] = row.id;
  }
}

const leadStatuses = ["new", "contacted", "qualified", "contacted", "qualified", "new", "contacted", "qualified"];
for (let i = 0; i < 8; i++) {
  const c = customers[i];
  const lid = id();
  const codes = Object.keys(sourceIds);
  await conn.execute(
    "INSERT INTO leads (id, tenant_id, customer_id, source_id, first_name, last_name, email, phone, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [lid, tenantId, customerIds[i], sourceIds[codes[i % codes.length]], c.first, c.last, c.email, c.phone, leadStatuses[i], `Lead from ${codes[i % codes.length]}`]
  );
}

const channels = ["instagram", "whatsapp", "website", "facebook"];
const convIds = [];
for (let i = 0; i < 6; i++) {
  const convId = id();
  const custId = customerIds[i];
  convIds.push(convId);
  await conn.execute(
    "INSERT INTO conversations (id, tenant_id, customer_id, channel, external_conversation_id, status) VALUES (?, ?, ?, ?, ?, 'open')",
    [convId, tenantId, custId, channels[i % channels.length], `ext-conv-${i + 1}`]
  );
  const msgs = [
    ["customer", "inbound", "Hi! What is the price for the cotton shirt?"],
    ["ai", "outbound", "Hello! The Classic Cotton Shirt is ₹799 and size L is in stock. Would you like to order?"],
    ["customer", "inbound", "Yes, I want size L please"],
  ];
  for (const [sender, dir, content] of msgs) {
    await conn.execute(
      "INSERT INTO messages (id, tenant_id, conversation_id, sender_type, direction, content) VALUES (?, ?, ?, ?, ?, ?)",
      [id(), tenantId, convId, sender, dir, content]
    );
  }
}

const orderStatuses = [
  ["delivered", "paid"],
  ["shipped", "paid"],
  ["processing", "paid"],
  ["pending_payment", "unpaid"],
  ["confirmed", "paid"],
  ["packed", "paid"],
];
for (let i = 0; i < 6; i++) {
  const oid = id();
  const onum = `ORD-20250828-${String(i + 1).padStart(4, "0")}`;
  const v = variantIds[i % variantIds.length];
  const total = v.price * (i % 2 + 1);
  const [status, payStatus] = orderStatuses[i];
  await conn.execute(
    `INSERT INTO orders (id, tenant_id, order_number, customer_id, status, payment_status, currency, subtotal, tax, discount, total)
     VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, 0, 0, ?)`,
    [oid, tenantId, onum, customerIds[i], status, payStatus, total, total]
  );
  await conn.execute(
    `INSERT INTO order_items (id, tenant_id, order_id, variant_id, product_id, product_name, variant_name, sku, quantity, unit_price, line_total, currency)
     VALUES (?, ?, ?, ?, ?, ?, 'Standard', ?, ?, ?, ?, 'INR')`,
    [id(), tenantId, oid, v.vid, v.pid, v.name, v.sku, i % 2 + 1, v.price, total]
  );
}

for (let i = 0; i < 3; i++) {
  await conn.execute(
    "INSERT INTO tasks (id, tenant_id, customer_id, title, description, priority, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')",
    [id(), tenantId, customerIds[i], `Follow up with ${customers[i].first}`, "Check order satisfaction", i === 0 ? "high" : "medium"]
  );
}

for (let i = 0; i < 4; i++) {
  await conn.execute(
    "INSERT INTO followups (id, tenant_id, customer_id, type, notes, status, scheduled_at) VALUES (?, ?, ?, 'payment', ?, 'pending', DATE_ADD(NOW(), INTERVAL ? DAY))",
    [id(), tenantId, customerIds[i + 3], "Payment reminder for pending order", i + 1]
  );
}
}

if (await tableExists("channel_accounts")) {
  const [[{ chCnt }]] = await conn.query(
    "SELECT COUNT(*) as chCnt FROM channel_accounts WHERE tenant_id = ?",
    [tenantId]
  );
  if (Number(chCnt) === 0) {
    await conn.execute(
      "INSERT INTO channel_accounts (id, tenant_id, channel, name, status, config) VALUES (?, ?, 'instagram', 'Instagram Store', 'active', ?)",
      [id(), tenantId, JSON.stringify({ autoReply: true, businessName: "Demo Store" })]
    );
    await conn.execute(
      "INSERT INTO channel_accounts (id, tenant_id, channel, name, status, config) VALUES (?, ?, 'whatsapp', 'WhatsApp Sales', 'active', ?)",
      [id(), tenantId, JSON.stringify({ autoReply: true, welcomeMessage: "Hi from Demo Store!" })]
    );
    await conn.execute(
      "INSERT INTO channel_accounts (id, tenant_id, channel, name, status, widget_key, config) VALUES (?, ?, 'website', 'Website Chat', 'active', ?, ?)",
      [id(), tenantId, randomUUID().slice(0, 16), JSON.stringify({ autoReply: true, businessName: "Demo Store" })]
    );
  }
}

if (await tableExists("workflows")) {
  const [[{ wfCnt }]] = await conn.query(
    "SELECT COUNT(*) as wfCnt FROM workflows WHERE tenant_id = ?",
    [tenantId]
  );
  if (Number(wfCnt) === 0) {
    await conn.execute(
      "INSERT INTO workflows (id, tenant_id, name, description, trigger_type, status) VALUES (?, ?, 'Lead follow-up', 'Auto follow-up when lead created', 'lead.created', 'active')",
      [id(), tenantId]
    );
    await conn.execute(
      "INSERT INTO workflows (id, tenant_id, name, description, trigger_type, status) VALUES (?, ?, 'Order paid notify', 'Notify on payment success', 'order.paid', 'active')",
      [id(), tenantId]
    );
  }
}

if (await tableExists("carts")) {
  const [[{ cartCnt }]] = await conn.query("SELECT COUNT(*) as cartCnt FROM carts WHERE tenant_id = ?", [tenantId]);
  if (Number(cartCnt) === 0) {
    const [variants] = await conn.query(
      "SELECT pv.id as vid, pv.product_id as pid, pv.price, p.name FROM product_variants pv JOIN products p ON p.id = pv.product_id WHERE pv.tenant_id = ? LIMIT 3",
      [tenantId]
    );
    const [custs] = await conn.query("SELECT id FROM customers WHERE tenant_id = ? LIMIT 3", [tenantId]);
    for (let i = 0; i < Math.min(3, custs.length, variants.length); i++) {
      const cartId = id();
      const v = variants[i];
      await conn.execute(
        "INSERT INTO carts (id, tenant_id, customer_id, status, currency) VALUES (?, ?, ?, ?, 'INR')",
        [cartId, tenantId, custs[i].id, i === 0 ? "active" : "abandoned"]
      );
      await conn.execute(
        `INSERT INTO cart_items (id, tenant_id, cart_id, variant_id, product_id, product_name, variant_name, quantity, unit_price, currency)
         VALUES (?, ?, ?, ?, ?, ?, 'Standard', ?, ?, 'INR')`,
        [id(), tenantId, cartId, v.vid, v.pid, v.name, i + 1, v.price]
      );
    }
  }
}

if (await tableExists("invoices")) {
  const [[{ invCnt }]] = await conn.query("SELECT COUNT(*) as invCnt FROM invoices WHERE tenant_id = ?", [tenantId]);
  if (Number(invCnt) === 0) {
    const [orders] = await conn.query(
      "SELECT id, customer_id, total, payment_status FROM orders WHERE tenant_id = ? LIMIT 5",
      [tenantId]
    );
    for (let i = 0; i < orders.length; i++) {
      const o = orders[i];
      const invId = id();
      await conn.execute(
        `INSERT INTO invoices (id, tenant_id, order_id, invoice_number, customer_id, status, currency, subtotal, total, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?)`,
        [
          invId, tenantId, o.id, `INV-20250828-${String(i + 1).padStart(4, "0")}`, o.customer_id,
          o.payment_status === "paid" ? "paid" : "issued", o.total, o.total,
          o.payment_status === "paid" ? new Date() : null,
        ]
      );
      if (await tableExists("shipments")) {
        const shipStatuses = ["delivered", "in_transit", "pending", "out_for_delivery", "label_created"];
        await conn.execute(
          `INSERT INTO shipments (id, tenant_id, order_id, invoice_id, provider, tracking_number, status, carrier)
           VALUES (?, ?, ?, ?, 'mock', ?, ?, 'BlueDart')`,
          [id(), tenantId, o.id, invId, `TRK${100000 + i}`, shipStatuses[i % shipStatuses.length]]
        );
      }
    }
  }
}

if (await tableExists("message_templates") && await tableExists("campaigns")) {
  const [[{ demoCampCnt }]] = await conn.query(
    "SELECT COUNT(*) as demoCampCnt FROM campaigns WHERE tenant_id = ? AND name = 'August Promo Blast'",
    [tenantId]
  );
  if (Number(demoCampCnt) === 0) {
    const BASIC_TEMPLATES = [
      { name: "Welcome Message", meta: "welcome_customer", category: "UTILITY", header: "Welcome to {{1}}!", body: "Hi {{1}}, thanks for connecting with us on WhatsApp. Reply anytime — our AI assistant is ready to help you shop, track orders, and pay securely.", footer: "Demo Store", vars: ["first_name"] },
      { name: "Order Confirmation", meta: "order_confirmation", category: "UTILITY", header: null, body: "Hi {{1}}, your order {{2}} is confirmed! Total: {{3}}. We will notify you when it ships.", footer: "Demo Store", vars: ["first_name", "order_number", "amount"] },
      { name: "Payment Reminder", meta: "payment_reminder", category: "UTILITY", header: null, body: "Hi {{1}}, your order {{2}} payment of {{3}} is pending. Pay now: {{4}}", footer: null, vars: ["first_name", "order_number", "amount", "payment_link"] },
      { name: "Delivery Update", meta: "delivery_update", category: "UTILITY", header: null, body: "Good news {{1}}! Your order {{2}} is out for delivery. Tracking: {{3}}.", footer: null, vars: ["first_name", "order_number", "tracking_id"] },
      { name: "Promo Offer", meta: "promo_offer", category: "MARKETING", header: "Special offer", body: "Hi {{1}}! Get {{2}} off on {{3}}. Valid till {{4}}. Reply SHOP to order.", footer: "Limited time", vars: ["first_name", "discount", "product_name", "valid_until"] },
      { name: "Abandoned Cart", meta: "abandoned_cart", category: "MARKETING", header: null, body: "Hi {{1}}, you left items worth {{2}} in your cart. Checkout: {{3}}", footer: null, vars: ["first_name", "cart_total", "checkout_link"] },
      { name: "Lead Follow-up", meta: "lead_followup", category: "UTILITY", header: null, body: "Hi {{1}}, thanks for your interest in {{2}}. Can we help you place an order today?", footer: null, vars: ["first_name", "product_interest"] },
      { name: "OTP Verification", meta: "otp_verification", category: "AUTHENTICATION", header: null, body: "Your verification code is {{1}}. Valid for 10 minutes.", footer: null, vars: ["otp_code"] },
      { name: "Flash Sale Alert", meta: "flash_sale_alert", category: "MARKETING", header: "Flash sale", body: "Hi {{1}}! {{2}} ends in 2 hours. Tap to shop: {{3}}", footer: "Demo Store", vars: ["first_name", "product_name", "checkout_link"], status: "pending", system: false },
    ];

    const templateIds = {};
    for (const tpl of BASIC_TEMPLATES) {
      const [existing] = await conn.query(
        "SELECT id FROM message_templates WHERE tenant_id = ? AND meta_template_name = ? LIMIT 1",
        [tenantId, tpl.meta]
      );
      if (existing.length) {
        templateIds[tpl.meta] = existing[0].id;
      } else {
        const tid = id();
        templateIds[tpl.meta] = tid;
        await conn.execute(
          `INSERT INTO message_templates
            (id, tenant_id, channel, name, meta_template_name, language, category, status,
             header_text, body_text, footer_text, variables, is_system)
           VALUES (?, ?, 'whatsapp', ?, ?, 'en', ?, ?, ?, ?, ?, ?, ?)`,
          [
            tid, tenantId, tpl.name, tpl.meta, tpl.category, tpl.status ?? "approved",
            tpl.header, tpl.body, tpl.footer, JSON.stringify(tpl.vars), tpl.system !== false,
          ]
        );
      }
    }

    const [waRows] = await conn.query(
      "SELECT id FROM channel_accounts WHERE tenant_id = ? AND channel = 'whatsapp' LIMIT 1",
      [tenantId]
    );
    const waChannelId = waRows[0]?.id ?? null;

    const [custRows] = await conn.query(
      "SELECT id, first_name, last_name, phone FROM customers WHERE tenant_id = ? AND deleted_at IS NULL AND phone IS NOT NULL ORDER BY created_at LIMIT 10",
      [tenantId]
    );
    const [leadRows] = await conn.query(
      "SELECT id, first_name, last_name, phone FROM leads WHERE tenant_id = ? AND deleted_at IS NULL AND phone IS NOT NULL ORDER BY created_at LIMIT 6",
      [tenantId]
    );

    const recipientStatuses = ["read", "read", "read", "read", "read", "delivered", "delivered", "delivered", "sent", "failed"];
    const daysAgo = (d) => new Date(Date.now() - d * 86400000);

    async function seedCampaign({
      name, templateMeta, audienceType, status, recipients, scheduledAt, startedAt, completedAt,
    }) {
      const campId = id();
      const tplId = templateIds[templateMeta];
      let sent = 0, delivered = 0, read = 0, failed = 0;

      await conn.execute(
        `INSERT INTO campaigns
          (id, tenant_id, channel_account_id, template_id, name, status, audience_type,
           scheduled_at, started_at, completed_at, total_recipients, sent_count, delivered_count, read_count, failed_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
        [campId, tenantId, waChannelId, tplId, name, status, audienceType, scheduledAt ?? null, startedAt ?? null, completedAt ?? null, recipients.length]
      );

      for (let i = 0; i < recipients.length; i++) {
        const r = recipients[i];
        const rid = id();
        const st = r.status ?? recipientStatuses[i % recipientStatuses.length];
        const msgId = st === "failed" ? null : `wamid.demo.${randomUUID().slice(0, 12)}`;
        const sentAt = st !== "pending" && st !== "failed" ? (r.sentAt ?? daysAgo(3 - (i % 3))) : null;
        const deliveredAt = ["delivered", "read"].includes(st) ? (r.deliveredAt ?? daysAgo(2 - (i % 2))) : null;
        const readAt = st === "read" ? (r.readAt ?? daysAgo(1)) : null;
        const errMsg = st === "failed" ? (r.error ?? "Invalid phone number format") : null;

        if (st !== "pending" && st !== "failed") sent++;
        if (["delivered", "read"].includes(st)) delivered++;
        if (st === "read") read++;
        if (st === "failed") failed++;

        await conn.execute(
          `INSERT INTO campaign_recipients
            (id, tenant_id, campaign_id, customer_id, phone, recipient_name, variables, status,
             external_message_id, error_message, sent_at, delivered_at, read_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            rid, tenantId, campId, r.customerId ?? null, r.phone, r.name,
            JSON.stringify(r.vars ?? { first_name: r.name?.split(" ")[0] ?? "Customer" }),
            st, msgId, errMsg, sentAt, deliveredAt, readAt,
          ]
        );
      }

      await conn.execute(
        `UPDATE campaigns SET sent_count = ?, delivered_count = ?, read_count = ?, failed_count = ? WHERE id = ?`,
        [sent, delivered, read, failed, campId]
      );
    }

    const customerRecipients = custRows.map((c, i) => ({
      customerId: c.id,
      phone: c.phone,
      name: [c.first_name, c.last_name].filter(Boolean).join(" "),
      status: recipientStatuses[i % recipientStatuses.length],
    }));

    await seedCampaign({
      name: "August Promo Blast",
      templateMeta: "promo_offer",
      audienceType: "all_customers",
      status: "completed",
      startedAt: daysAgo(5),
      completedAt: daysAgo(5),
      recipients: customerRecipients,
    });

    await seedCampaign({
      name: "Welcome Series — Week 1",
      templateMeta: "welcome_customer",
      audienceType: "all_customers",
      status: "completed",
      startedAt: daysAgo(12),
      completedAt: daysAgo(12),
      recipients: customerRecipients.slice(0, 8).map((r, i) => ({
        ...r,
        status: ["read", "read", "delivered", "delivered", "delivered", "sent", "sent", "read"][i],
      })),
    });

    await seedCampaign({
      name: "Abandoned Cart Recovery",
      templateMeta: "abandoned_cart",
      audienceType: "all_customers",
      status: "completed",
      startedAt: daysAgo(2),
      completedAt: daysAgo(2),
      recipients: customerRecipients.slice(0, 6).map((r, i) => ({
        ...r,
        status: ["read", "delivered", "delivered", "sent", "failed", "read"][i],
        vars: { first_name: r.name.split(" ")[0], cart_total: "₹2,499", checkout_link: "https://shop.demo.store/cart" },
      })),
    });

    await seedCampaign({
      name: "Payment Reminders — Pending Orders",
      templateMeta: "payment_reminder",
      audienceType: "all_customers",
      status: "completed",
      startedAt: daysAgo(1),
      completedAt: daysAgo(1),
      recipients: customerRecipients.slice(0, 4).map((r, i) => ({
        ...r,
        status: ["delivered", "read", "sent", "delivered"][i],
        vars: { first_name: r.name.split(" ")[0], order_number: "ORD-20250825-0003", amount: "₹1,299", payment_link: "https://pay.demo.store/link" },
      })),
    });

    const leadRecipients = leadRows.map((l, i) => ({
      customerId: null,
      phone: l.phone,
      name: [l.first_name, l.last_name].filter(Boolean).join(" "),
      status: ["read", "delivered", "sent", "read", "delivered", "failed"][i] ?? "sent",
      vars: { first_name: l.first_name, product_interest: "Running Sneakers" },
    }));

    await seedCampaign({
      name: "Lead Nurture — Q3",
      templateMeta: "lead_followup",
      audienceType: "leads",
      status: "completed",
      startedAt: daysAgo(7),
      completedAt: daysAgo(7),
      recipients: leadRecipients,
    });

    await seedCampaign({
      name: "Diwali Preview — Scheduled",
      templateMeta: "promo_offer",
      audienceType: "all_customers",
      status: "scheduled",
      scheduledAt: daysAgo(-14),
      recipients: customerRecipients.map((r) => ({ ...r, status: "pending" })),
    });

    await seedCampaign({
      name: "Flash Sale Draft",
      templateMeta: "flash_sale_alert",
      audienceType: "all_customers",
      status: "draft",
      recipients: [],
    });

    console.log("Seeded WhatsApp campaign demo data (templates + 7 campaigns with tracking)");
  }
}

const counts = async (table, extra = "") => {
  const [[row]] = await conn.query(
    `SELECT COUNT(*) as n FROM ${table} WHERE tenant_id = ? ${extra}`,
    [tenantId]
  );
  return Number(row.n);
};

console.log(JSON.stringify({
  tenantId,
  counts: {
    products: await counts("products", "AND deleted_at IS NULL"),
    customers: await counts("customers", "AND deleted_at IS NULL"),
    leads: await counts("leads", "AND deleted_at IS NULL"),
    conversations: await counts("conversations"),
    orders: await counts("orders"),
    channels: await tableExists("channel_accounts") ? await counts("channel_accounts") : 0,
    workflows: await tableExists("workflows") ? await counts("workflows") : 0,
    carts: await tableExists("carts") ? await counts("carts") : 0,
    invoices: await tableExists("invoices") ? await counts("invoices") : 0,
    shipments: await tableExists("shipments") ? await counts("shipments") : 0,
    templates: await tableExists("message_templates") ? await counts("message_templates") : 0,
    campaigns: await tableExists("campaigns") ? await counts("campaigns") : 0,
    campaignRecipients: await tableExists("campaign_recipients") ? await counts("campaign_recipients") : 0,
  },
  login: "admin@demo.com / Demo1234",
}, null, 2));
await conn.end();
