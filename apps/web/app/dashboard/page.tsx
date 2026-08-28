"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ConnectHub } from "@/components/ConnectHub";
import {
  IconUsers,
  IconLead,
  IconChat,
  IconOrder,
  IconBox,
  IconRupee,
  IconTrend,
  IconChannel,
  IconSpark,
  IconCart,
  IconTask,
  IconWorkflow,
  IconMegaphone,
} from "@/components/Icons";
import { apiFetch } from "@/lib/api";
import styles from "./dashboard.module.css";

interface MeData {
  tenant: { name: string; status: string };
  user: { firstName: string };
  roles: string[];
  capabilities: string[];
}

interface OrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  currency: string;
  createdAt: string;
}

interface LeadRow {
  id: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  email: string | null;
}

interface ConversationRow {
  id: string;
  channel: string;
  status: string;
  lastMessageAt: string | null;
}

interface DashboardStats {
  customers: number;
  leads: number;
  conversations: number;
  products: number;
  orders: number;
  revenue: number;
}

const TONE_CLASS: Record<string, string> = {
  green: styles.moduleGreen,
  teal: styles.moduleTeal,
  blue: styles.moduleBlue,
  amber: styles.moduleAmber,
  purple: styles.modulePurple,
  slate: styles.moduleSlate,
};
const MODULE_TILES = [
  { href: "/crm/customers", label: "Customers", desc: "Manage contacts", icon: IconUsers, tone: "green" },
  { href: "/crm/leads", label: "Leads", desc: "Social pipeline", icon: IconLead, tone: "teal" },
  { href: "/crm/conversations", label: "Inbox", desc: "All channels", icon: IconChat, tone: "blue" },
  { href: "/commerce/products", label: "Products", desc: "Catalog & variants", icon: IconBox, tone: "green" },
  { href: "/commerce/orders", label: "Orders", desc: "Sales & fulfillment", icon: IconOrder, tone: "amber" },
  { href: "/commerce/carts", label: "Carts", desc: "Active baskets", icon: IconCart, tone: "purple" },
  { href: "/channels", label: "Channels", desc: "WhatsApp & social", icon: IconChannel, tone: "blue" },
  { href: "/ai/chat", label: "AI Agent", desc: "Sales assistant", icon: IconSpark, tone: "green" },
  { href: "/crm/tasks", label: "Tasks", desc: "Team work", icon: IconTask, tone: "slate" },
  { href: "/marketing/whatsapp", label: "WA Campaigns", desc: "Templates & bulk send", icon: IconMegaphone, tone: "green" },
] as const;

function metaTotal(result: { meta?: Record<string, unknown> }): number {
  return Number(result.meta?.total ?? 0);
}

function formatMoney(amount: number, currency = "INR") {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

function statusClass(status: string) {
  if (status === "delivered" || status === "paid" || status === "qualified") return styles.badgeActive;
  if (status === "pending_payment" || status === "new") return styles.badgePending;
  return styles.badge;
}

export default function DashboardPage() {
  const [me, setMe] = useState<MeData | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);

  useEffect(() => {
    async function load() {
      const [meRes, custRes, leadRes, convRes, prodRes, orderRes, recentOrders, recentLeads, recentConvs] =
        await Promise.all([
          apiFetch<MeData>("/auth/me"),
          apiFetch<unknown[]>("/customers?limit=1"),
          apiFetch<unknown[]>("/leads?limit=1"),
          apiFetch<unknown[]>("/conversations?limit=1"),
          apiFetch<unknown[]>("/products?limit=1"),
          apiFetch<OrderRow[]>("/orders?limit=1"),
          apiFetch<OrderRow[]>("/orders?limit=5"),
          apiFetch<LeadRow[]>("/leads?limit=5"),
          apiFetch<ConversationRow[]>("/conversations?limit=5"),
        ]);

      if (meRes.success && meRes.data) setMe(meRes.data);
      if (recentOrders.success && recentOrders.data) setOrders(recentOrders.data);
      if (recentLeads.success && recentLeads.data) setLeads(recentLeads.data);
      if (recentConvs.success && recentConvs.data) setConversations(recentConvs.data);

      let revenue = 0;
      if (orderRes.success && orderRes.data) {
        const allOrders = await apiFetch<OrderRow[]>("/orders?limit=100");
        if (allOrders.success && allOrders.data) {
          revenue = allOrders.data
            .filter((o) => o.paymentStatus === "paid")
            .reduce((sum, o) => sum + Number(o.total), 0);
        }
      }

      setStats({
        customers: metaTotal(custRes),
        leads: metaTotal(leadRes),
        conversations: metaTotal(convRes),
        products: metaTotal(prodRes),
        orders: metaTotal(orderRes),
        revenue,
      });
    }
    load();
  }, []);

  return (
    <DashboardLayout>
      <div className={styles.dashboardHero}>
        <div>
          <p className={styles.dashboardEyebrow}>Business overview</p>
          <h1 className={styles.dashboardTitle}>
            {me ? `${me.tenant.name} Dashboard` : "Dashboard"}
          </h1>
          <p className={styles.dashboardSubtitle}>
            AI-powered CRM, commerce, and channel automation — live demo workspace
          </p>
        </div>
        <div className={styles.heroBadge}>
          <IconTrend size={20} />
          <span>Demo mode</span>
        </div>
      </div>

      <ConnectHub variant="compact" />

      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiGreen}`}>
          <div className={styles.kpiIcon}><IconUsers size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Customers</span>
            <span className={styles.kpiValue}>{stats?.customers ?? "—"}</span>
          </div>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiTeal}`}>
          <div className={styles.kpiIcon}><IconLead size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Leads</span>
            <span className={styles.kpiValue}>{stats?.leads ?? "—"}</span>
          </div>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiBlue}`}>
          <div className={styles.kpiIcon}><IconChat size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Conversations</span>
            <span className={styles.kpiValue}>{stats?.conversations ?? "—"}</span>
          </div>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiAmber}`}>
          <div className={styles.kpiIcon}><IconOrder size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Orders</span>
            <span className={styles.kpiValue}>{stats?.orders ?? "—"}</span>
          </div>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiPurple}`}>
          <div className={styles.kpiIcon}><IconBox size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Products</span>
            <span className={styles.kpiValue}>{stats?.products ?? "—"}</span>
          </div>
        </div>
        <div className={`${styles.kpiCard} ${styles.kpiGreen}`}>
          <div className={styles.kpiIcon}><IconRupee size={22} /></div>
          <div className={styles.kpiBody}>
            <span className={styles.kpiLabel}>Revenue (paid)</span>
            <span className={styles.kpiValue}>{stats ? formatMoney(stats.revenue) : "—"}</span>
          </div>
        </div>
      </div>

      <h2 className={styles.sectionTitle}>Modules</h2>
      <div className={styles.moduleGrid}>
        {MODULE_TILES.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link key={mod.href} href={mod.href} className={`${styles.moduleTile} ${TONE_CLASS[mod.tone] ?? ""}`}>
              <div className={styles.moduleTileIcon}><Icon size={24} /></div>
              <div>
                <div className={styles.moduleTileLabel}>{mod.label}</div>
                <div className={styles.moduleTileDesc}>{mod.desc}</div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className={styles.dashboardColumns}>
        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2>Recent orders</h2>
            <Link href="/commerce/orders">View all</Link>
          </div>
          {orders.length === 0 ? (
            <p className={styles.panelEmpty}>No orders yet</p>
          ) : (
            <ul className={styles.activityList}>
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/commerce/orders/${o.id}`} className={styles.activityRow}>
                    <span className={styles.activityIcon}><IconOrder size={16} /></span>
                    <span className={styles.activityMain}>
                      <strong>{o.orderNumber}</strong>
                      <span>{formatMoney(Number(o.total), o.currency)}</span>
                    </span>
                    <span className={`${styles.badge} ${statusClass(o.status)}`}>{o.status.replace(/_/g, " ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2>Recent leads</h2>
            <Link href="/crm/leads">View all</Link>
          </div>
          {leads.length === 0 ? (
            <p className={styles.panelEmpty}>No leads yet</p>
          ) : (
            <ul className={styles.activityList}>
              {leads.map((l) => (
                <li key={l.id}>
                  <Link href="/crm/leads" className={styles.activityRow}>
                    <span className={styles.activityIcon}><IconLead size={16} /></span>
                    <span className={styles.activityMain}>
                      <strong>{[l.firstName, l.lastName].filter(Boolean).join(" ") || "Lead"}</strong>
                      <span>{l.email ?? "—"}</span>
                    </span>
                    <span className={`${styles.badge} ${statusClass(l.status)}`}>{l.status}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2>Live conversations</h2>
            <Link href="/crm/conversations">View all</Link>
          </div>
          {conversations.length === 0 ? (
            <p className={styles.panelEmpty}>No conversations yet</p>
          ) : (
            <ul className={styles.activityList}>
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link href="/crm/conversations" className={styles.activityRow}>
                    <span className={styles.activityIcon}><IconChat size={16} /></span>
                    <span className={styles.activityMain}>
                      <strong>{c.channel}</strong>
                      <span>{c.lastMessageAt ? new Date(c.lastMessageAt).toLocaleString() : "Active now"}</span>
                    </span>
                    <span className={`${styles.badge} ${styles.badgeOpen}`}>{c.status}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
