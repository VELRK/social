"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DashboardLayout } from "@/components/DashboardLayout";
import { apiFetch } from "@/lib/api";
import styles from "../../../dashboard/dashboard.module.css";
import shared from "../../../page.module.css";

interface OrderItem {
  productName: string;
  variantName: string;
  sku: string | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  currency: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  notes: string | null;
  createdAt: string;
  items: OrderItem[];
}

interface HistoryEntry {
  fromStatus: string | null;
  toStatus: string;
  notes: string | null;
  createdAt: string;
}

interface Payment {
  id: string;
  status: string;
  amount: number;
  currency: string;
  paymentLinkUrl: string | null;
  paidAt: string | null;
}

const STATUS_OPTIONS = [
  "pending_payment",
  "confirmed",
  "processing",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

export default function OrderDetailPage() {
  const params = useParams();
  const orderId = String(params.id);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [newStatus, setNewStatus] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [paymentLoading, setPaymentLoading] = useState(false);

  const load = useCallback(async () => {
    const [orderResult, historyResult, paymentsResult] = await Promise.all([
      apiFetch<OrderDetail>(`/orders/${orderId}`),
      apiFetch<HistoryEntry[]>(`/orders/${orderId}/history`),
      apiFetch<Payment[]>(`/payments?orderId=${orderId}`),
    ]);
    if (orderResult.success && orderResult.data) {
      setOrder(orderResult.data);
      setNewStatus(orderResult.data.status);
    }
    if (historyResult.success && historyResult.data) setHistory(historyResult.data);
    if (paymentsResult.success && paymentsResult.data) setPayments(paymentsResult.data);
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  async function handleStatusUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!order || newStatus === order.status) return;
    setError("");
    setMessage("");
    const result = await apiFetch(`/orders/${orderId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: newStatus }),
    });
    if (!result.success) {
      setError(result.error?.message ?? "Failed to update status");
      return;
    }
    setMessage("Order status updated");
    load();
  }

  async function handleCreatePayment() {
    setPaymentLoading(true);
    setError("");
    setMessage("");
    const result = await apiFetch<Payment>("/payments", {
      method: "POST",
      body: JSON.stringify({ orderId }),
    });
    setPaymentLoading(false);
    if (!result.success) {
      setError(result.error?.message ?? "Failed to create payment link");
      return;
    }
    setMessage("Payment link created");
    load();
  }

  async function handleSimulatePayment(paymentId: string) {
    setPaymentLoading(true);
    setError("");
    const result = await apiFetch(`/payments/${paymentId}/simulate`, { method: "POST" });
    setPaymentLoading(false);
    if (!result.success) {
      setError(result.error?.message ?? "Failed to simulate payment");
      return;
    }
    setMessage("Payment simulated — order confirmed");
    load();
  }

  if (!order) {
    return (
      <DashboardLayout>
        <div className={styles.empty}>Loading order...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className={styles.pageHeader}>
        <div>
          <Link href="/commerce/orders" style={{ color: "var(--muted)", fontSize: "0.875rem" }}>
            ← Back to orders
          </Link>
          <h1 style={{ marginTop: "0.5rem" }}>{order.orderNumber}</h1>
        </div>
        <span className={`${styles.badge} ${styles.badgePending}`}>
          {order.status.replace(/_/g, " ")}
        </span>
      </div>

      <div className={shared.stats}>
        <div className={shared.statCard}>
          <h3>Payment</h3>
          <p>{order.paymentStatus}</p>
        </div>
        <div className={shared.statCard}>
          <h3>Subtotal</h3>
          <p>{order.currency} {order.subtotal.toFixed(2)}</p>
        </div>
        <div className={shared.statCard}>
          <h3>Total</h3>
          <p>{order.currency} {order.total.toFixed(2)}</p>
        </div>
      </div>

      <h2 style={{ fontSize: "1rem", margin: "1.5rem 0 0.75rem" }}>Line items</h2>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Product</th>
            <th>Variant</th>
            <th>SKU</th>
            <th>Qty</th>
            <th>Unit price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, i) => (
            <tr key={i}>
              <td>{item.productName}</td>
              <td>{item.variantName}</td>
              <td>{item.sku ?? "—"}</td>
              <td>{item.quantity}</td>
              <td>{item.unitPrice.toFixed(2)}</td>
              <td>{item.lineTotal.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ fontSize: "1rem", margin: "1.5rem 0 0.75rem" }}>Payment</h2>
      {order.paymentStatus !== "paid" && (
        <div className={styles.toolbar} style={{ marginBottom: "1rem" }}>
          <button
            className={shared.primaryBtn}
            onClick={handleCreatePayment}
            disabled={paymentLoading}
          >
            {paymentLoading ? "Creating..." : "Create payment link"}
          </button>
        </div>
      )}
      {payments.length === 0 ? (
        <div className={styles.empty}>No payments for this order yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Status</th>
              <th>Amount</th>
              <th>Link</th>
              <th>Paid at</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className={`${styles.badge} ${p.status === "succeeded" ? styles.badgeActive : styles.badgePending}`}>
                    {p.status}
                  </span>
                </td>
                <td>{p.currency} {p.amount.toFixed(2)}</td>
                <td>
                  {p.paymentLinkUrl ? (
                    <a href={p.paymentLinkUrl} target="_blank" rel="noreferrer" style={{ fontSize: "0.8125rem" }}>
                      Open link
                    </a>
                  ) : "—"}
                </td>
                <td>{p.paidAt ? new Date(p.paidAt).toLocaleString() : "—"}</td>
                <td>
                  {p.status === "pending" && (
                    <button
                      className={shared.secondaryBtn}
                      onClick={() => handleSimulatePayment(p.id)}
                      disabled={paymentLoading}
                    >
                      Simulate pay
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ fontSize: "1rem", margin: "1.5rem 0 0.75rem" }}>Update status</h2>
      {error && <div className={shared.error}>{error}</div>}
      {message && (
        <div style={{ color: "var(--success)", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {message}
        </div>
      )}
      <form onSubmit={handleStatusUpdate} className={styles.toolbar}>
        <select
          className={styles.filterSelect}
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value)}
          style={{ flex: 1 }}
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
          ))}
        </select>
        <button type="submit" className={shared.primaryBtn} disabled={newStatus === order.status}>
          Update
        </button>
      </form>

      <h2 style={{ fontSize: "1rem", margin: "1.5rem 0 0.75rem" }}>Status history</h2>
      {history.length === 0 ? (
        <div className={styles.empty}>No history yet.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>From</th>
              <th>To</th>
              <th>Notes</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h, i) => (
              <tr key={i}>
                <td>{h.fromStatus?.replace(/_/g, " ") ?? "—"}</td>
                <td>{h.toStatus.replace(/_/g, " ")}</td>
                <td>{h.notes ?? "—"}</td>
                <td>{new Date(h.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}
