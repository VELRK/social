import { apiClient, unwrap } from './client';
import type { Paginated } from './types';

export type CustomerAddress = {
  id: string;
  label: string;
  name: string;
  phone?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
};

export type WishlistRow = {
  id: string;
  productId: string;
  variantId?: string | null;
  product?: { id: string; name: string };
  variant?: { id: string; sku: string } | null;
};

export type CustomerRow = {
  id: string;
  customerCode: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  status: string;
  notes?: string | null;
  groupName?: string | null;
  totalPurchases: string;
  outstandingBalance: string;
  createdAt: string;
  _count?: { orders: number };
  addresses?: CustomerAddress[];
  wishlist?: WishlistRow[];
};

export type OrderItemRow = {
  id: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: string;
  discount: string;
  tax: string;
  total: string;
};

export type OrderEventRow = {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  note?: string | null;
  createdAt: string;
};

export type PaymentRow = {
  id: string;
  orderId: string;
  provider: string;
  providerRef?: string | null;
  amount: string;
  status: string;
  method: string;
  note?: string | null;
  createdAt: string;
  order?: { id: string; orderNumber: string; total: string };
};

export type ShipmentRow = {
  id: string;
  status: string;
  trackingNumber?: string | null;
  carrier?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
};

export type AddressSnapshot = {
  name?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
};

export type OrderRow = {
  id: string;
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: string;
  discount: string;
  tax: string;
  shippingFee: string;
  total: string;
  notes?: string | null;
  createdAt: string;
  shippingAddress?: AddressSnapshot;
  billingAddress?: AddressSnapshot;
  customer?: { id: string; name: string; email?: string | null; phone?: string | null };
  coupon?: { id: string; code: string; name: string } | null;
  shippingMethod?: { id: string; name: string; code: string } | null;
  items?: OrderItemRow[];
  events?: OrderEventRow[];
  payments?: PaymentRow[];
  shipments?: ShipmentRow[];
};

export type CouponRow = {
  id: string;
  code: string;
  name: string;
  type: string;
  value: string;
  minOrder: string;
  maxDiscount?: string | null;
  usageLimit?: number | null;
  usedCount: number;
  perCustomerLimit?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
};

export type OfferRow = {
  id: string;
  name: string;
  type: string;
  value: string;
  buyQty?: number | null;
  getQty?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  isActive: boolean;
  productId?: string | null;
  categoryId?: string | null;
  product?: { id: string; name: string } | null;
  category?: { id: string; name: string } | null;
};

export type ShippingMethodRow = {
  id: string;
  code: string;
  name: string;
  type: string;
  rate: string;
  minOrderForFree?: string | null;
  estimatedDays?: number | null;
  carrier?: string | null;
  isActive: boolean;
};

type Query = Record<string, string | number | boolean | undefined>;

export const customerClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<CustomerRow>>(apiClient.get('/customers', { params }));
  },
  get(id: string) {
    return unwrap<CustomerRow>(apiClient.get(`/customers/${id}`));
  },
  create(body: object) {
    return unwrap<CustomerRow>(apiClient.post('/customers', body));
  },
  update(id: string, body: object) {
    return unwrap<CustomerRow>(apiClient.patch(`/customers/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/customers/${id}`));
  },
  addAddress(id: string, body: object) {
    return unwrap<CustomerAddress>(apiClient.post(`/customers/${id}/addresses`, body));
  },
  removeAddress(id: string, addressId: string) {
    return unwrap(apiClient.delete(`/customers/${id}/addresses/${addressId}`));
  },
  addWishlist(id: string, body: object) {
    return unwrap(apiClient.post(`/customers/${id}/wishlist`, body));
  },
  removeWishlist(id: string, productId: string) {
    return unwrap(apiClient.delete(`/customers/${id}/wishlist/${productId}`));
  },
};

export const orderClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<OrderRow>>(apiClient.get('/orders', { params }));
  },
  get(id: string) {
    return unwrap<OrderRow>(apiClient.get(`/orders/${id}`));
  },
  create(body: object) {
    return unwrap<OrderRow>(apiClient.post('/orders', body));
  },
  update(id: string, body: object) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}`, body));
  },
  export() {
    return unwrap<unknown[]>(apiClient.get('/orders/export'));
  },
  approve(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/approve`, { note }));
  },
  pack(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/pack`, { note }));
  },
  ship(id: string, body: { note?: string; trackingNumber?: string; carrier?: string } = {}) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/ship`, body));
  },
  deliver(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/deliver`, { note }));
  },
  cancel(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/cancel`, { note }));
  },
  refund(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/refund`, { note }));
  },
  returnRequest(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/return-request`, { note }));
  },
  completeReturn(id: string, note?: string) {
    return unwrap<OrderRow>(apiClient.patch(`/orders/${id}/return`, { note }));
  },
};

export const paymentClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<PaymentRow>>(apiClient.get('/payments', { params }));
  },
  get(id: string) {
    return unwrap<PaymentRow>(apiClient.get(`/payments/${id}`));
  },
  create(body: object) {
    return unwrap<PaymentRow>(apiClient.post('/payments', body));
  },
  refund(id: string, body: object = {}) {
    return unwrap<PaymentRow>(apiClient.post(`/payments/${id}/refund`, body));
  },
};

export const shippingClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<ShippingMethodRow>>(apiClient.get('/shipping-methods', { params }));
  },
  get(id: string) {
    return unwrap<ShippingMethodRow>(apiClient.get(`/shipping-methods/${id}`));
  },
  create(body: object) {
    return unwrap<ShippingMethodRow>(apiClient.post('/shipping-methods', body));
  },
  update(id: string, body: object) {
    return unwrap<ShippingMethodRow>(apiClient.patch(`/shipping-methods/${id}`, body));
  },
};

export const couponClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<CouponRow>>(apiClient.get('/coupons', { params }));
  },
  get(id: string) {
    return unwrap<CouponRow>(apiClient.get(`/coupons/${id}`));
  },
  create(body: object) {
    return unwrap<CouponRow>(apiClient.post('/coupons', body));
  },
  update(id: string, body: object) {
    return unwrap<CouponRow>(apiClient.patch(`/coupons/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/coupons/${id}`));
  },
  preview(body: object) {
    return unwrap<{ discount: string; couponId: string; code: string }>(apiClient.post('/coupons/preview', body));
  },
};

export const offerClient = {
  list(params: Query = {}) {
    return unwrap<Paginated<OfferRow>>(apiClient.get('/offers', { params }));
  },
  get(id: string) {
    return unwrap<OfferRow>(apiClient.get(`/offers/${id}`));
  },
  create(body: object) {
    return unwrap<OfferRow>(apiClient.post('/offers', body));
  },
  update(id: string, body: object) {
    return unwrap<OfferRow>(apiClient.patch(`/offers/${id}`, body));
  },
  remove(id: string) {
    return unwrap(apiClient.delete(`/offers/${id}`));
  },
};
