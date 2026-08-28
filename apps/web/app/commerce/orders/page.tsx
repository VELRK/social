"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Order {
  id: string;
  orderNumber: string;
  customerId: string | null;
  status: string;
  paymentStatus: string;
  total: number;
  currency: string;
  createdAt: string;
}

export default function OrdersPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search) params.set("q", search);
    const result = await apiFetch<Order[]>(`/orders?${params}`);
    if (result.success && result.data) setItems(result.data);
  }, [statusFilter, search]);

  useEffect(() => { load(); }, [load]);

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/orders" title="Orders" subtitle="Sales, payments, and fulfillment" />

      <div className={styles.toolbar}>
        <input
          className={styles.searchInput}
          placeholder="Search by order number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="pending_payment">Pending payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {items.length === 0 ? (
        <div className={styles.empty}>No orders yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Order #</th>
              <th>Status</th>
              <th>Payment</th>
              <th>Total</th>
              <th>Date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((o) => (
              <tr key={o.id}>
                <td>{o.orderNumber}</td>
                <td>
                  <span className={`${styles.badge} ${o.status === "pending_payment" ? styles.badgePending : styles.badgeActive}`}>
                    {o.status.replace(/_/g, " ")}
                  </span>
                </td>
                <td>{o.paymentStatus}</td>
                <td>{o.currency} {o.total.toFixed(2)}</td>
                <td>{new Date(o.createdAt).toLocaleDateString()}</td>
                <td>
                  <Link href={`/commerce/orders/${o.id}`} className={shared.secondaryBtn}>
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}
