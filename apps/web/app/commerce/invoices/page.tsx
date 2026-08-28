"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ModuleHeader } from "@/components/ModuleHeader";
import { apiFetch, getToken } from "@/lib/api";
import styles from "../../dashboard/dashboard.module.css";
import shared from "../../page.module.css";

interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  status: string;
  total: number;
  currency: string;
  issuedAt: string;
}

export default function InvoicesPage() {
  const [items, setItems] = useState<Invoice[]>([]);

  const load = useCallback(async () => {
    const result = await apiFetch<Invoice[]>("/invoices");
    if (result.success && result.data) setItems(result.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function openPdf(invoiceId: string) {
    const token = getToken();
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
    const res = await fetch(`${apiUrl}/api/v1/invoices/${invoiceId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const html = await res.text();
    const blob = new Blob([html], { type: "text/html" });
    window.open(URL.createObjectURL(blob), "_blank");
  }

  return (
    <DashboardLayout>
      <ModuleHeader path="/commerce/invoices" title="Invoices" subtitle="Billing documents and payment status" />

      {items.length === 0 ? (
        <div className={styles.empty}>No invoices yet. Invoices are auto-generated when orders are paid.</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Order</th>
              <th>Status</th>
              <th>Total</th>
              <th>Issued</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.invoiceNumber}</td>
                <td>
                  <Link href={`/commerce/orders/${inv.orderId}`} style={{ fontSize: "0.8125rem" }}>
                    View order
                  </Link>
                </td>
                <td>
                  <span className={`${styles.badge} ${inv.status === "paid" ? styles.badgeActive : ""}`}>
                    {inv.status}
                  </span>
                </td>
                <td>{inv.currency} {inv.total.toFixed(2)}</td>
                <td>{new Date(inv.issuedAt).toLocaleDateString()}</td>
                <td>
                  <button className={shared.secondaryBtn} onClick={() => openPdf(inv.id)}>
                    View PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </DashboardLayout>
  );
}
