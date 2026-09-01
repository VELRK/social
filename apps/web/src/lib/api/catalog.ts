import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export function mediaUrl(url?: string | null) {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  return `${api.replace(/\/api\/v1\/?$/, '')}${url}`;
}

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  parentId?: string | null;
  parent?: { id: string; name: string } | null;
  sortOrder: number;
};

export type BrandRow = {
  id: string;
  name: string;
  slug: string;
  website?: string | null;
  isActive: boolean;
};

export type AttributeValue = {
  id: string;
  value: string;
  slug: string;
  colorHex?: string | null;
  sortOrder: number;
};

export type AttributeRow = {
  id: string;
  name: string;
  code: string;
  dataType: string;
  isVariant: boolean;
  isFilterable: boolean;
  isRequired: boolean;
  values: AttributeValue[];
};

export type ProductRow = {
  id: string;
  name: string;
  productCode: string;
  sku?: string | null;
  slug: string;
  status: string;
  productType: string;
  price?: string;
  stock?: number;
  brand?: { id: string; name: string } | null;
  category?: { id: string; name: string } | null;
  isFeatured?: boolean;
  imageUrl?: string | null;
};

export type ProductDetail = ProductRow & {
  shortDescription?: string | null;
  description?: string | null;
  brandId?: string | null;
  categoryId?: string | null;
  taxClass?: string | null;
  weight?: string | null;
  length?: string | null;
  width?: string | null;
  height?: string | null;
  isNewArrival?: boolean;
  isSpecialProduct?: boolean;
  isHotSale?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  variants: {
    id: string;
    sku: string;
    barcode?: string | null;
    price: string;
    salePrice?: string | null;
    costPrice?: string | null;
    isDefault: boolean;
    status: string;
    stock: number;
    attributes: {
      attribute: { id: string; name: string };
      attributeValue: { id: string; value: string };
    }[];
    stocks: { quantity: number; warehouse: { id: string; name: string } }[];
  }[];
  attributes: {
    attributeId: string;
    attributeValueId?: string | null;
    textValue?: string | null;
    attribute: { id: string; name: string };
    attributeValue?: { id: string; value: string } | null;
  }[];
  media: Array<{
    id: string;
    url: string;
    isPrimary: boolean;
    filename: string;
    kind: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
    mimeType?: string;
    alt?: string | null;
  }>;
};

export type WarehouseRow = {
  id: string;
  code: string;
  name: string;
  address?: string | null;
  isDefault: boolean;
  isActive: boolean;
};

export type StockRow = {
  id: string;
  quantity: number;
  reserved: number;
  available: number;
  lowStockThreshold: number;
  isLow: boolean;
  warehouse: { id: string; code: string; name: string };
  variant: {
    id: string;
    sku: string;
    product: { id: string; name: string; productCode: string };
  };
};

export type MovementRow = {
  id: string;
  type: string;
  quantity: number;
  quantityBefore: number;
  quantityAfter: number;
  note?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  createdAt: string;
  warehouse: { code: string; name: string };
  variant: { sku: string; product: { name: string } };
};

export type InventorySummary = {
  skuLocations: number;
  onHand: number;
  reserved: number;
  available: number;
  lowStock: number;
};

export const categoryClient = {
  list(params: Record<string, string | number | boolean | undefined> = {}) {
    return unwrap<Paginated<CategoryRow>>(apiClient.get('/categories', { params }));
  },
  create(body: object) {
    return unwrap<CategoryRow>(apiClient.post('/categories', body));
  },
  update(id: string, body: object) {
    return unwrap<CategoryRow>(apiClient.patch(`/categories/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/categories/${id}`));
  },
};

export const brandClient = {
  list(params: Record<string, string | number | boolean | undefined> = {}) {
    return unwrap<Paginated<BrandRow>>(apiClient.get('/brands', { params }));
  },
  create(body: object) {
    return unwrap<BrandRow>(apiClient.post('/brands', body));
  },
  update(id: string, body: object) {
    return unwrap<BrandRow>(apiClient.patch(`/brands/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/brands/${id}`));
  },
};

export const attributeClient = {
  list(params: Record<string, string | number | boolean | undefined> = {}) {
    return unwrap<Paginated<AttributeRow>>(apiClient.get('/attributes', { params }));
  },
  create(body: object) {
    return unwrap<AttributeRow>(apiClient.post('/attributes', body));
  },
  update(id: string, body: object) {
    return unwrap<AttributeRow>(apiClient.patch(`/attributes/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/attributes/${id}`));
  },
  addValue(id: string, body: object) {
    return unwrap<AttributeValue>(apiClient.post(`/attributes/${id}/values`, body));
  },
  removeValue(id: string, valueId: string) {
    return unwrap(apiClient.delete(`/attributes/${id}/values/${valueId}`));
  },
};

export const productClient = {
  list(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<ProductRow>>(apiClient.get('/products', { params }));
  },
  get(id: string) {
    return unwrap<ProductDetail>(apiClient.get(`/products/${id}`));
  },
  create(body: object) {
    return unwrap<ProductDetail>(apiClient.post('/products', body));
  },
  update(id: string, body: object) {
    return unwrap<ProductDetail>(apiClient.patch(`/products/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/products/${id}`));
  },
  publish(id: string) {
    return unwrap<ProductDetail>(apiClient.patch(`/products/${id}/publish`));
  },
  unpublish(id: string) {
    return unwrap<ProductDetail>(apiClient.patch(`/products/${id}/unpublish`));
  },
  duplicate(id: string) {
    return unwrap<ProductDetail>(apiClient.post(`/products/${id}/duplicate`));
  },
  export() {
    return unwrap<unknown[]>(apiClient.get('/products/export'));
  },
  saveVariant(productId: string, body: object) {
    return unwrap<ProductDetail>(apiClient.post(`/products/${productId}/variants`, body));
  },
  removeVariant(productId: string, variantId: string) {
    return unwrap<ProductDetail>(apiClient.delete(`/products/${productId}/variants/${variantId}`));
  },
};

export const mediaClient = {
  list(ownerType: string, ownerId: string) {
    return unwrap<ProductDetail['media']>(apiClient.get('/media', { params: { ownerType, ownerId } }));
  },
  upload(ownerType: string, ownerId: string, file: File, opts?: { isPrimary?: boolean; alt?: string }) {
    const data = new FormData();
    data.append('file', file);
    data.append('ownerType', ownerType);
    data.append('ownerId', ownerId);
    if (opts?.isPrimary) data.append('isPrimary', 'true');
    if (opts?.alt) data.append('alt', opts.alt);
    return unwrap(apiClient.post('/media', data));
  },
  link(ownerType: string, ownerId: string, url: string) {
    return unwrap(apiClient.post('/media/link', { ownerType, ownerId, url }));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/media/${id}`));
  },
  primary(id: string) {
    return unwrap(apiClient.patch(`/media/${id}/primary`));
  },
};

export const inventoryClient = {
  warehouses(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<WarehouseRow>>(apiClient.get('/warehouses', { params }));
  },
  createWarehouse(body: object) {
    return unwrap<WarehouseRow>(apiClient.post('/warehouses', body));
  },
  updateWarehouse(id: string, body: object) {
    return unwrap<WarehouseRow>(apiClient.patch(`/warehouses/${id}`, body));
  },
  removeWarehouse(id: string) {
    return unwrap(apiClient.delete(`/warehouses/${id}`));
  },
  stock(params: Record<string, string | number | boolean | undefined> = {}) {
    return unwrap<Paginated<StockRow>>(apiClient.get('/inventory/stock', { params }));
  },
  summary() {
    return unwrap<InventorySummary>(apiClient.get('/inventory/summary'));
  },
  movements(params: Record<string, string | number | undefined> = {}) {
    return unwrap<Paginated<MovementRow>>(apiClient.get('/inventory/movements', { params }));
  },
  adjust(body: object) {
    return unwrap(apiClient.post('/inventory/adjust', body));
  },
  transfer(body: object) {
    return unwrap(apiClient.post('/inventory/transfer', body));
  },
};

export type PaymentLinkRow = {
  id: string;
  productId: string;
  variantId?: string | null;
  code: string;
  title: string;
  amount: string;
  currency: string;
  status: string;
  provider: string;
  note?: string | null;
  url: string;
  paidAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
};

export const paymentLinkClient = {
  list(productId: string) {
    return unwrap<PaymentLinkRow[]>(apiClient.get(`/products/${productId}/payment-links`));
  },
  create(productId: string, body: object) {
    return unwrap<PaymentLinkRow>(apiClient.post(`/products/${productId}/payment-links`, body));
  },
  update(id: string, body: object) {
    return unwrap<PaymentLinkRow>(apiClient.patch(`/payment-links/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/payment-links/${id}`));
  },
};

