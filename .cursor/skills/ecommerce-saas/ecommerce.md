# Ecommerce domain (Phase 02+)

Do not implement these tables until the current phase requires them. Design so they plug into the same tenant + RBAC + audit patterns.

## Product

```text
id, tenant_id, product_code, sku, name, slug, short_description,
description, brand_id, category_id, status, product_type, tax_class,
weight, length, width, height, is_featured, is_new_arrival,
is_special_product, is_hot_sale, seo_title, seo_description,
created_at, updated_at, deleted_at
```

Flags are not a closed set — additional ecommerce flags must be introducible later (JSON metadata / flags table). Product code, SKU, and barcode are separate. Product code unique per tenant (or globally by config). SKU unique per business rule.

## Variants

Product → Variant → SKU. Example: T-Shirt Red/S, Red/M, Blue/L.

Each variant: `sku, barcode, price, sale_price, cost_price, stock, weight, image, status`.

## Attributes (dynamic, not hardcoded on product)

```text
attributes, attribute_values, product_attributes, variant_attributes
```

Examples: Color, Size, Material, RAM, Storage.

## Categories

Hierarchical `parent_id`. Create, update, delete, reorder, activate/deactivate, SEO, image, slug.

## Inventory

Warehouse, Stock, Stock Movement, Stock Adjustment, Stock Transfer, Low Stock, Inventory History.

Movement types: PURCHASE, SALE, RETURN, ADJUSTMENT, TRANSFER_IN, TRANSFER_OUT, DAMAGE, CANCELLED_ORDER.

Never manipulate stock without a stock movement. Use transactions and concurrency protection.

## Customers

```text
id, tenant_id, customer_code, name, email, phone, status, created_at, updated_at
```

Addresses, order history, total purchases, outstanding balance, notes, tags, groups, communication history.

## Orders

Lifecycle: PENDING → CONFIRMED → PROCESSING → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED, plus CANCELLED, RETURN_REQUESTED, RETURNED, REFUNDED.

```text
order_id, tenant_id, customer_id, order_number, subtotal, discount,
tax, shipping_fee, total, payment_status, order_status,
shipping_address, billing_address, created_at, updated_at
```

Order items preserve product information at purchase time.

COD, online, and partial payment. COD uses an appropriate payment status.

## Payments

Provider-independent: PaymentService → PaymentProviderAdapter (Razorpay, Stripe, other).

States: PENDING, AUTHORIZED, PAID, FAILED, REFUNDED, PARTIALLY_REFUNDED.

Webhooks: received, validated, stored, processed asynchronously, idempotent.

## Shipping

ShippingService → ShippingProviderAdapter. Zones, methods, rates, tracking, shipment status, delivery partner, ETA.

## Coupons and offers

Coupons: code, percentage/fixed, min order, max discount, usage limits, dates, applicable products/categories/customers.

Offers: BOGO, % off, flat off, category/product/first-order/festival. Engine must be extensible.

## Media

Main image, gallery, variant images, videos, documents. Metadata in MySQL, binaries in storage adapters: Local, S3, Cloud.

## Tax and money

Configurable tax rate, tax-inclusive/exclusive, product tax class, category tax. Configurable currency (default INR/₹; allow USD, EUR, GBP, SGD, AED).

## Search and SEO

Search by SKU, product code, name, barcode, category, brand (DB now; OpenSearch later). Products/categories: slug, meta title, meta description, canonical, structured data.

## i18n

Architecture supports English, Tamil, other languages. Do not hardcode user-visible strings inside business logic.
