import { OrderStatus, PaymentMethod, PaymentProvider, PaymentStatus, PrismaClient } from '@prisma/client';

type CatalogCtx = {
  tenantId: string;
  warehouseId: string;
  categories: Record<string, string>;
  brands: Record<string, string>;
  colorId: string;
  sizeId: string;
  colors: Record<string, string>;
  sizes: Record<string, string>;
};

const PRODUCTS: Array<{
  code: string;
  sku: string;
  name: string;
  slug: string;
  category: string;
  brand: string;
  type: 'SIMPLE' | 'VARIABLE';
  price: number;
  cost: number;
  featured?: boolean;
  variants?: Array<{ sku: string; color?: string; size?: string; price?: number }>;
}> = [
  {
    code: 'PRD-TEE-001',
    sku: 'TEE-CLASSIC',
    name: 'Classic Cotton Tee',
    slug: 'classic-cotton-tee',
    category: 'apparel',
    brand: 'ecomm-basics',
    type: 'VARIABLE',
    price: 799,
    cost: 320,
    featured: true,
    variants: [
      { sku: 'TEE-CLASSIC-GRN-M', color: 'green', size: 'm' },
      { sku: 'TEE-CLASSIC-GRN-L', color: 'green', size: 'l' },
      { sku: 'TEE-CLASSIC-WHT-M', color: 'white', size: 'm' },
      { sku: 'TEE-CLASSIC-NVY-L', color: 'navy', size: 'l' },
    ],
  },
  {
    code: 'PRD-SHIRT-002',
    sku: 'SHIRT-LINEN',
    name: 'Linen Work Shirt',
    slug: 'linen-work-shirt',
    category: 'apparel',
    brand: 'urban-weave',
    type: 'VARIABLE',
    price: 1899,
    cost: 740,
    variants: [
      { sku: 'SHIRT-LINEN-WHT-M', color: 'white', size: 'm' },
      { sku: 'SHIRT-LINEN-GRN-L', color: 'green', size: 'l' },
      { sku: 'SHIRT-LINEN-NVY-XL', color: 'navy', size: 'xl' },
    ],
  },
  {
    code: 'PRD-CHINO-003',
    sku: 'CHINO-SLIM',
    name: 'Slim Fit Chinos',
    slug: 'slim-fit-chinos',
    category: 'apparel',
    brand: 'urban-weave',
    type: 'VARIABLE',
    price: 1599,
    cost: 610,
    variants: [
      { sku: 'CHINO-SLIM-NVY-M', color: 'navy', size: 'm' },
      { sku: 'CHINO-SLIM-GRN-L', color: 'green', size: 'l' },
    ],
  },
  {
    code: 'PRD-HOOD-004',
    sku: 'HOOD-FLEECE',
    name: 'Fleece Hoodie',
    slug: 'fleece-hoodie',
    category: 'apparel',
    brand: 'coastline',
    type: 'VARIABLE',
    price: 2199,
    cost: 890,
    featured: true,
    variants: [
      { sku: 'HOOD-FLEECE-GRN-M', color: 'green', size: 'm' },
      { sku: 'HOOD-FLEECE-BLK-L', color: 'black', size: 'l' },
    ],
  },
  { code: 'PRD-JKT-005', sku: 'JKT-DENIM', name: 'Denim Jacket', slug: 'denim-jacket', category: 'apparel', brand: 'urban-weave', type: 'SIMPLE', price: 2899, cost: 1100 },
  {
    code: 'PRD-SHORT-006',
    sku: 'SHORT-RUN',
    name: 'Running Shorts',
    slug: 'running-shorts',
    category: 'apparel',
    brand: 'pulse-gear',
    type: 'VARIABLE',
    price: 999,
    cost: 380,
    variants: [
      { sku: 'SHORT-RUN-BLK-M', color: 'black', size: 'm' },
      { sku: 'SHORT-RUN-GRN-L', color: 'green', size: 'l' },
    ],
  },
  {
    code: 'PRD-LEG-007',
    sku: 'LEG-YOGA',
    name: 'Yoga Leggings',
    slug: 'yoga-leggings',
    category: 'apparel',
    brand: 'pulse-gear',
    type: 'VARIABLE',
    price: 1299,
    cost: 480,
    variants: [
      { sku: 'LEG-YOGA-BLK-S', color: 'black', size: 's' },
      { sku: 'LEG-YOGA-GRN-M', color: 'green', size: 'm' },
    ],
  },
  {
    code: 'PRD-KURTA-008',
    sku: 'KURTA-DAY',
    name: 'Everyday Kurta',
    slug: 'everyday-kurta',
    category: 'apparel',
    brand: 'ecomm-basics',
    type: 'VARIABLE',
    price: 1499,
    cost: 560,
    variants: [
      { sku: 'KURTA-DAY-WHT-M', color: 'white', size: 'm' },
      { sku: 'KURTA-DAY-GRN-L', color: 'green', size: 'l' },
    ],
  },
  {
    code: 'PRD-KIDS-009',
    sku: 'KIDS-TEE',
    name: 'Kids Cotton Tee',
    slug: 'kids-cotton-tee',
    category: 'apparel',
    brand: 'ecomm-basics',
    type: 'VARIABLE',
    price: 499,
    cost: 180,
    variants: [
      { sku: 'KIDS-TEE-GRN-S', color: 'green', size: 's' },
      { sku: 'KIDS-TEE-WHT-M', color: 'white', size: 'm' },
    ],
  },
  {
    code: 'PRD-SNEAK-010',
    sku: 'SNEAK-CANVAS',
    name: 'Canvas Sneakers',
    slug: 'canvas-sneakers',
    category: 'footwear',
    brand: 'coastline',
    type: 'VARIABLE',
    price: 2499,
    cost: 980,
    featured: true,
    variants: [
      { sku: 'SNEAK-CANVAS-WHT-M', color: 'white', size: 'm' },
      { sku: 'SNEAK-CANVAS-GRN-L', color: 'green', size: 'l' },
      { sku: 'SNEAK-CANVAS-NVY-XL', color: 'navy', size: 'xl' },
    ],
  },
  { code: 'PRD-BELT-011', sku: 'BELT-LEATHER', name: 'Leather Belt', slug: 'leather-belt', category: 'accessories', brand: 'urban-weave', type: 'SIMPLE', price: 899, cost: 340 },
  { code: 'PRD-SOCK-012', sku: 'SOCK-3PK', name: 'Cotton Socks 3-Pack', slug: 'cotton-socks-3-pack', category: 'accessories', brand: 'ecomm-basics', type: 'SIMPLE', price: 349, cost: 110 },
  { code: 'PRD-CAP-013', sku: 'CAP-WEEKEND', name: 'Weekend Cap', slug: 'weekend-cap', category: 'accessories', brand: 'coastline', type: 'SIMPLE', price: 599, cost: 190 },
  { code: 'PRD-BAG-014', sku: 'BAG-TRAVEL', name: 'Travel Backpack', slug: 'travel-backpack', category: 'accessories', brand: 'pulse-gear', type: 'SIMPLE', price: 1999, cost: 760 },
  { code: 'PRD-MUG-015', sku: 'MUG-CERAMIC', name: 'Ceramic Mug', slug: 'ceramic-mug', category: 'home', brand: 'home-nest', type: 'SIMPLE', price: 449, cost: 140 },
  { code: 'PRD-PILLOW-016', sku: 'PILLOW-THROW', name: 'Throw Pillow', slug: 'throw-pillow', category: 'home', brand: 'home-nest', type: 'SIMPLE', price: 799, cost: 250 },
  { code: 'PRD-DESK-017', sku: 'DESK-ORGANIZER', name: 'Desk Organizer', slug: 'desk-organizer', category: 'home', brand: 'home-nest', type: 'SIMPLE', price: 699, cost: 220 },
  { code: 'PRD-BOTTLE-018', sku: 'BOTTLE-STEEL', name: 'Stainless Bottle', slug: 'stainless-bottle', category: 'wellness', brand: 'pulse-gear', type: 'SIMPLE', price: 899, cost: 310 },
  { code: 'PRD-MAT-019', sku: 'MAT-YOGA', name: 'Yoga Mat', slug: 'yoga-mat', category: 'wellness', brand: 'pulse-gear', type: 'SIMPLE', price: 1299, cost: 430, featured: true },
  { code: 'PRD-BAND-020', sku: 'BAND-RESIST', name: 'Resistance Band', slug: 'resistance-band', category: 'wellness', brand: 'pulse-gear', type: 'SIMPLE', price: 399, cost: 90 },
  { code: 'PRD-STAND-021', sku: 'STAND-PHONE', name: 'Phone Stand', slug: 'phone-stand', category: 'accessories', brand: 'ecomm-basics', type: 'SIMPLE', price: 299, cost: 80 },
  { code: 'PRD-MOUSE-022', sku: 'MOUSE-WIRELESS', name: 'Wireless Mouse', slug: 'wireless-mouse', category: 'accessories', brand: 'ecomm-basics', type: 'SIMPLE', price: 1099, cost: 410 },
  { code: 'PRD-LAMP-023', sku: 'LAMP-DESK', name: 'Desk Lamp', slug: 'desk-lamp', category: 'home', brand: 'home-nest', type: 'SIMPLE', price: 1599, cost: 540 },
  { code: 'PRD-SCARF-024', sku: 'SCARF-COTTON', name: 'Cotton Scarf', slug: 'cotton-scarf', category: 'accessories', brand: 'coastline', type: 'SIMPLE', price: 649, cost: 200 },
  { code: 'PRD-TOWEL-025', sku: 'TOWEL-KITCHEN', name: 'Kitchen Towel Set', slug: 'kitchen-towel-set', category: 'home', brand: 'home-nest', type: 'SIMPLE', price: 549, cost: 160 },
];

export async function seedDemoCatalog(prisma: PrismaClient, tenantId: string) {
  const warehouse = await prisma.warehouse.upsert({
    where: { tenantId_code: { tenantId, code: 'MAIN' } },
    update: { name: 'Main warehouse', isDefault: true, isActive: true },
    create: { tenantId, code: 'MAIN', name: 'Main warehouse', isDefault: true, isActive: true },
  });

  const categories: Record<string, string> = {};
  for (const row of [
    { slug: 'apparel', name: 'Apparel' },
    { slug: 'footwear', name: 'Footwear' },
    { slug: 'home', name: 'Home' },
    { slug: 'accessories', name: 'Accessories' },
    { slug: 'wellness', name: 'Wellness' },
  ]) {
    const created = await prisma.category.upsert({
      where: { tenantId_slug: { tenantId, slug: row.slug } },
      update: { name: row.name, isActive: true },
      create: { tenantId, name: row.name, slug: row.slug, isActive: true },
    });
    categories[row.slug] = created.id;
  }

  const brands: Record<string, string> = {};
  for (const row of [
    { slug: 'ecomm-basics', name: 'Ecomm Basics' },
    { slug: 'urban-weave', name: 'Urban Weave' },
    { slug: 'coastline', name: 'Coastline' },
    { slug: 'home-nest', name: 'Home Nest' },
    { slug: 'pulse-gear', name: 'Pulse Gear' },
  ]) {
    const created = await prisma.brand.upsert({
      where: { tenantId_slug: { tenantId, slug: row.slug } },
      update: { name: row.name, isActive: true },
      create: { tenantId, name: row.name, slug: row.slug, isActive: true },
    });
    brands[row.slug] = created.id;
  }

  const color = await prisma.attribute.upsert({
    where: { tenantId_code: { tenantId, code: 'color' } },
    update: { name: 'Color', isVariant: true, dataType: 'COLOR' },
    create: { tenantId, name: 'Color', code: 'color', dataType: 'COLOR', isVariant: true, isFilterable: true },
  });
  const size = await prisma.attribute.upsert({
    where: { tenantId_code: { tenantId, code: 'size' } },
    update: { name: 'Size', isVariant: true, dataType: 'SELECT' },
    create: { tenantId, name: 'Size', code: 'size', dataType: 'SELECT', isVariant: true, isFilterable: true },
  });

  const colors: Record<string, string> = {};
  for (const [index, value] of ['Green', 'White', 'Navy', 'Black'].entries()) {
    const slug = value.toLowerCase();
    const row = await prisma.attributeValue.upsert({
      where: { attributeId_slug: { attributeId: color.id, slug } },
      update: { value },
      create: { tenantId, attributeId: color.id, value, slug, sortOrder: index },
    });
    colors[slug] = row.id;
  }
  const sizes: Record<string, string> = {};
  for (const [index, value] of ['S', 'M', 'L', 'XL'].entries()) {
    const slug = value.toLowerCase();
    const row = await prisma.attributeValue.upsert({
      where: { attributeId_slug: { attributeId: size.id, slug } },
      update: { value },
      create: { tenantId, attributeId: size.id, value, slug, sortOrder: index },
    });
    sizes[slug] = row.id;
  }

  const ctx: CatalogCtx = {
    tenantId,
    warehouseId: warehouse.id,
    categories,
    brands,
    colorId: color.id,
    sizeId: size.id,
    colors,
    sizes,
  };

  const variantsBySku = new Map<string, { id: string; productId: string; productName: string; sku: string; price: number }>();
  for (const spec of PRODUCTS) {
    const created = await upsertProduct(prisma, ctx, spec);
    for (const variant of created) {
      variantsBySku.set(variant.sku, variant);
    }
  }

  await seedDemoCommerce(prisma, ctx, [...variantsBySku.values()]);
}

async function upsertProduct(
  prisma: PrismaClient,
  ctx: CatalogCtx,
  spec: (typeof PRODUCTS)[number],
) {
  const product = await prisma.product.upsert({
    where: { tenantId_productCode: { tenantId: ctx.tenantId, productCode: spec.code } },
    update: {
      name: spec.name,
      slug: spec.slug,
      sku: spec.sku,
      brandId: ctx.brands[spec.brand],
      categoryId: ctx.categories[spec.category],
      status: 'ACTIVE',
      productType: spec.type,
      isFeatured: Boolean(spec.featured),
      deletedAt: null,
    },
    create: {
      tenantId: ctx.tenantId,
      productCode: spec.code,
      sku: spec.sku,
      name: spec.name,
      slug: spec.slug,
      shortDescription: spec.name,
      description: `${spec.name} for the Demo Store catalog.`,
      brandId: ctx.brands[spec.brand],
      categoryId: ctx.categories[spec.category],
      status: 'ACTIVE',
      productType: spec.type,
      isFeatured: Boolean(spec.featured),
    },
  });

  const variantSpecs = spec.variants?.length
    ? spec.variants
    : [{ sku: spec.sku, price: spec.price }];

  const result: Array<{ id: string; productId: string; productName: string; sku: string; price: number }> = [];
  for (const [index, variantSpec] of variantSpecs.entries()) {
    const price = variantSpec.price ?? spec.price;
    const variant = await prisma.productVariant.upsert({
      where: { tenantId_sku: { tenantId: ctx.tenantId, sku: variantSpec.sku } },
      update: {
        productId: product.id,
        price,
        costPrice: spec.cost,
        isDefault: index === 0,
        status: 'ACTIVE',
        deletedAt: null,
      },
      create: {
        tenantId: ctx.tenantId,
        productId: product.id,
        sku: variantSpec.sku,
        price,
        costPrice: spec.cost,
        isDefault: index === 0,
        status: 'ACTIVE',
      },
    });
    if (variantSpec.color) {
      await prisma.variantAttribute.upsert({
        where: { variantId_attributeId: { variantId: variant.id, attributeId: ctx.colorId } },
        update: { attributeValueId: ctx.colors[variantSpec.color] },
        create: {
          tenantId: ctx.tenantId,
          variantId: variant.id,
          attributeId: ctx.colorId,
          attributeValueId: ctx.colors[variantSpec.color],
        },
      });
    }
    if (variantSpec.size) {
      await prisma.variantAttribute.upsert({
        where: { variantId_attributeId: { variantId: variant.id, attributeId: ctx.sizeId } },
        update: { attributeValueId: ctx.sizes[variantSpec.size] },
        create: {
          tenantId: ctx.tenantId,
          variantId: variant.id,
          attributeId: ctx.sizeId,
          attributeValueId: ctx.sizes[variantSpec.size],
        },
      });
    }
    const stock = await prisma.stock.upsert({
      where: { warehouseId_variantId: { warehouseId: ctx.warehouseId, variantId: variant.id } },
      update: {},
      create: {
        tenantId: ctx.tenantId,
        warehouseId: ctx.warehouseId,
        variantId: variant.id,
        quantity: 40,
        lowStockThreshold: 5,
      },
    });
    if (stock.quantity === 40) {
      const movementCount = await prisma.stockMovement.count({
        where: { variantId: variant.id, referenceType: 'SEED' },
      });
      if (!movementCount) {
        await prisma.stockMovement.create({
          data: {
            tenantId: ctx.tenantId,
            warehouseId: ctx.warehouseId,
            variantId: variant.id,
            type: 'PURCHASE',
            quantity: 40,
            quantityBefore: 0,
            quantityAfter: 40,
            note: 'Seed opening stock',
            referenceType: 'SEED',
          },
        });
      }
    }
    result.push({ id: variant.id, productId: product.id, productName: spec.name, sku: variant.sku, price });
  }
  return result;
}

async function seedDemoCommerce(
  prisma: PrismaClient,
  ctx: CatalogCtx,
  variants: Array<{ id: string; productId: string; productName: string; sku: string; price: number }>,
) {
  const customers = [
    { code: 'CUS-1001', name: 'Priya Sharma', email: 'priya@demo.local', phone: '9876543210', city: 'Chennai' },
    { code: 'CUS-1002', name: 'Arjun Menon', email: 'arjun@demo.local', phone: '9876500002', city: 'Bengaluru' },
    { code: 'CUS-1003', name: 'Meera Iyer', email: 'meera@demo.local', phone: '9876500003', city: 'Coimbatore' },
    { code: 'CUS-1004', name: 'Rahul Khan', email: 'rahul@demo.local', phone: '9876500004', city: 'Hyderabad' },
    { code: 'CUS-1005', name: 'Sana Patel', email: 'sana@demo.local', phone: '9876500005', city: 'Pune' },
    { code: 'CUS-1006', name: 'Vikram Rao', email: 'vikram@demo.local', phone: '9876500006', city: 'Madurai' },
  ];
  const customerIds: string[] = [];
  for (const row of customers) {
    const created = await prisma.customer.upsert({
      where: { tenantId_customerCode: { tenantId: ctx.tenantId, customerCode: row.code } },
      update: { name: row.name, email: row.email, status: 'ACTIVE' },
      create: {
        tenantId: ctx.tenantId,
        customerCode: row.code,
        name: row.name,
        email: row.email,
        phone: row.phone,
        status: 'ACTIVE',
        groupName: 'Retail',
      },
    });
    customerIds.push(created.id);
    const addressCount = await prisma.customerAddress.count({ where: { customerId: created.id } });
    if (!addressCount) {
      await prisma.customerAddress.create({
        data: {
          tenantId: ctx.tenantId,
          customerId: created.id,
          label: 'Home',
          name: row.name,
          phone: row.phone,
          line1: `12 ${row.city} Main Road`,
          city: row.city,
          state: 'Tamil Nadu',
          postalCode: '600002',
          country: 'IN',
          isDefaultShipping: true,
          isDefaultBilling: true,
        },
      });
    }
  }

  const shipping = await prisma.shippingMethod.upsert({
    where: { tenantId_code: { tenantId: ctx.tenantId, code: 'STANDARD' } },
    update: { name: 'Standard delivery', rate: 50, isActive: true },
    create: {
      tenantId: ctx.tenantId,
      code: 'STANDARD',
      name: 'Standard delivery',
      type: 'FLAT',
      rate: 50,
      estimatedDays: 5,
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { tenantId_code: { tenantId: ctx.tenantId, code: 'WELCOME10' } },
    update: { name: 'Welcome 10%', isActive: true, value: 10 },
    create: {
      tenantId: ctx.tenantId,
      code: 'WELCOME10',
      name: 'Welcome 10%',
      type: 'PERCENTAGE',
      value: 10,
      minOrder: 500,
      maxDiscount: 200,
      isActive: true,
    },
  });
  const offer = await prisma.offer.findFirst({ where: { tenantId: ctx.tenantId, name: 'Apparel festival 5%' } });
  if (!offer) {
    await prisma.offer.create({
      data: {
        tenantId: ctx.tenantId,
        name: 'Apparel festival 5%',
        type: 'FESTIVAL',
        value: 5,
        categoryId: ctx.categories.apparel,
        isActive: true,
      },
    });
  }
  if (variants[0]) {
    await prisma.wishlistItem.upsert({
      where: { customerId_productId: { customerId: customerIds[0], productId: variants[0].productId } },
      update: { variantId: variants[0].id },
      create: {
        tenantId: ctx.tenantId,
        customerId: customerIds[0],
        productId: variants[0].productId,
        variantId: variants[0].id,
      },
    });
  }

  if (variants.length < 8) return;

  const statuses: Array<{ order: OrderStatus; payment: PaymentStatus; daysAgo: number; qty: number[] }> = [
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 1, qty: [1, 2] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 2, qty: [1] },
    { order: OrderStatus.SHIPPED, payment: PaymentStatus.PAID, daysAgo: 3, qty: [2, 1] },
    { order: OrderStatus.PROCESSING, payment: PaymentStatus.PAID, daysAgo: 4, qty: [1, 1, 1] },
    { order: OrderStatus.CONFIRMED, payment: PaymentStatus.PAID, daysAgo: 5, qty: [1, 2] },
    { order: OrderStatus.PENDING, payment: PaymentStatus.PENDING, daysAgo: 6, qty: [1] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 8, qty: [2] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 9, qty: [1, 1] },
    { order: OrderStatus.OUT_FOR_DELIVERY, payment: PaymentStatus.PAID, daysAgo: 10, qty: [1, 1] },
    { order: OrderStatus.PACKED, payment: PaymentStatus.PAID, daysAgo: 11, qty: [3] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 13, qty: [1, 1, 2] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 15, qty: [1] },
    { order: OrderStatus.CANCELLED, payment: PaymentStatus.FAILED, daysAgo: 16, qty: [1] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 18, qty: [2, 1] },
    { order: OrderStatus.SHIPPED, payment: PaymentStatus.PAID, daysAgo: 20, qty: [1, 1] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 22, qty: [1, 2, 1] },
    { order: OrderStatus.PENDING, payment: PaymentStatus.PENDING, daysAgo: 24, qty: [1] },
    { order: OrderStatus.DELIVERED, payment: PaymentStatus.PAID, daysAgo: 27, qty: [2] },
  ];

  for (const [index, spec] of statuses.entries()) {
    const createdAt = new Date();
    createdAt.setDate(createdAt.getDate() - spec.daysAgo);
    const customerId = customerIds[index % customerIds.length];
    const customer = customers[index % customers.length];
    const address = {
      name: customer.name,
      phone: customer.phone,
      line1: `12 ${customer.city} Main Road`,
      city: customer.city,
      state: 'Tamil Nadu',
      postalCode: '600002',
      country: 'IN',
    };
    const lines = spec.qty.map((quantity, lineIndex) => {
      const variant = variants[(index * 2 + lineIndex) % variants.length];
      return { variant, quantity, total: variant.price * quantity };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
    const shippingFee = 50;
    const tax = Math.round(subtotal * 0.05 * 100) / 100;
    const total = subtotal + shippingFee + tax;
    const orderNumber = `ORD-SEED-${String(index + 1).padStart(3, '0')}`;
    const existing = await prisma.order.findFirst({
      where: { tenantId: ctx.tenantId, orderNumber },
    });
    if (existing) continue;
    const order = await prisma.order.create({
      data: {
        tenantId: ctx.tenantId,
        customerId,
        orderNumber,
        subtotal,
        discount: 0,
        tax,
        shippingFee,
        total,
        paymentStatus: spec.payment,
        orderStatus: spec.order,
        paymentMethod: spec.payment === PaymentStatus.PAID ? PaymentMethod.ONLINE : PaymentMethod.COD,
        shippingMethodId: shipping.id,
        warehouseId: ctx.warehouseId,
        shippingAddress: address,
        billingAddress: address,
        notes: 'Seeded demo order',
        createdAt,
        updatedAt: createdAt,
        items: {
          create: lines.map((line) => ({
            tenantId: ctx.tenantId,
            productId: line.variant.productId,
            variantId: line.variant.id,
            productName: line.variant.productName,
            sku: line.variant.sku,
            quantity: line.quantity,
            unitPrice: line.variant.price,
            total: line.total,
            snapshot: { sku: line.variant.sku },
          })),
        },
        events: {
          create: [{ tenantId: ctx.tenantId, toStatus: spec.order, note: 'Seeded' }],
        },
        payments: {
          create: [
            {
              tenantId: ctx.tenantId,
              provider: spec.payment === PaymentStatus.PAID ? PaymentProvider.MANUAL : PaymentProvider.COD,
              amount: total,
              status: spec.payment,
              method: spec.payment === PaymentStatus.PAID ? PaymentMethod.ONLINE : PaymentMethod.COD,
              note: 'Seeded payment',
              createdAt,
            },
          ],
        },
      },
    });
    await prisma.customer.update({
      where: { id: customerId },
      data: { totalPurchases: { increment: spec.payment === PaymentStatus.PAID ? total : 0 } },
    });
    if (spec.order !== OrderStatus.CANCELLED && spec.order !== OrderStatus.PENDING) {
      for (const line of lines) {
        const stock = await prisma.stock.findUnique({
          where: { warehouseId_variantId: { warehouseId: ctx.warehouseId, variantId: line.variant.id } },
        });
        if (!stock || stock.quantity < line.quantity) continue;
        await prisma.stock.update({
          where: { id: stock.id },
          data: { quantity: { decrement: line.quantity } },
        });
        await prisma.stockMovement.create({
          data: {
            tenantId: ctx.tenantId,
            warehouseId: ctx.warehouseId,
            variantId: line.variant.id,
            type: 'SALE',
            quantity: -line.quantity,
            quantityBefore: stock.quantity,
            quantityAfter: stock.quantity - line.quantity,
            referenceType: 'Order',
            referenceId: order.id,
            note: 'Seed sale',
          },
        });
      }
    }
  }
}
