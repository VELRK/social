"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Shipment {
  id: string;
  orderId: string;
  trackingNumber: string | null;
  carrier: string | null;
  status: string;
  estimatedDeliveryAt: string | null;
  createdAt: string;
}

interface TrackingEvent {
  status: string;
  description: string | null;
  location: string | null;
  occurredAt: string;
}

interface Tracking {
  trackingNumber: string | null;
  status: string;
  carrier: string | null;
  events: TrackingEvent[];
}

export default function ShipmentsPage() {
  const [items, setItems] = useState<Shipment[]>([]);
  const [tracking, setTracking] = useState<Tracking | null>(null);

  const load = useCallback(async () => {
    const result = await apiFetch<Shipment[]>("/shipments");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function viewTracking(shipmentId: string) {
    const result = await apiFetch<Tracking>(`/shipments/${shipmentId}/tracking`);
    if (result.success && result.data) {
      setTracking(result.data);
    }
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/shipments" title="Shipments" subtitle="Delivery tracking and logistics" />

      {items.length === 0 ? (
        <div className={styles.empty}>No shipments yet. Shipments are auto-created for paid orders with a shipping address.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Tracking #</th>
              <th>Carrier</th>
              <th>Status</th>
              <th>Est. delivery</th>
              <th>Order</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s.id}>
                <td>{s.trackingNumber ?? "—"}</td>
                <td>{s.carrier ?? "—"}</td>
                <td>
                  <span className={`${styles.badge} ${styles.badgeOpen}`}>{s.status.replace(/_/g, " ")}</span>
                </td>
                <td>{s.estimatedDeliveryAt ? new Date(s.estimatedDeliveryAt).toLocaleDateString() : "—"}</td>
                <td>
                  <Link href={`/commerce/orders/${s.orderId}`} style={{ fontSize: "0.8125rem" }}>View order</Link>
                </td>
                <td>
                  <button className={shared.secondaryBtn} onClick={() => viewTracking(s.id)}>Track</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tracking && (
        <div className={styles.modal} onClick={() => setTracking(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <h2>Tracking {tracking.trackingNumber}</h2>
            <p style={{ color: "var(--muted)", fontSize: "0.875rem" }}>
              {tracking.carrier} — {tracking.status.replace(/_/g, " ")}
            </p>
            {tracking.events.length === 0 ? (
              <p>No events yet.</p>
            ) : (
              <table className={styles.table} style={{ marginTop: "1rem" }}>
                <thead>
                  <tr><th>Status</th><th>Description</th><th>Location</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {tracking.events.map((e, i) => (
                    <tr key={i}>
                      <td>{e.status}</td>
                      <td>{e.description ?? "—"}</td>
                      <td>{e.location ?? "—"}</td>
                      <td>{new Date(e.occurredAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
