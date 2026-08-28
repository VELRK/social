"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiFetch, clearToken, getToken } from "@/lib/api";
import { NAV_ICONS } from "@/components/Icons";
import styles from "@/app/dashboard/dashboard.module.css";
import shared from "@/app/page.module.css";

interface MeData {
  user: { firstName: string; lastName: string; email: string };
  tenant: { name: string; slug: string; status: string };
  roles: string[];
}

type NavLink = { href: string; label: string; desc?: string };

const CRM_LINKS: NavLink[] = [
  { href: "/dashboard", label: "Overview", desc: "Business snapshot" },
  { href: "/crm/customers", label: "Customers", desc: "Contacts & profiles" },
  { href: "/crm/leads", label: "Leads", desc: "Social & sales pipeline" },
  { href: "/crm/conversations", label: "Conversations", desc: "Omnichannel inbox" },
  { href: "/channels", label: "Channels", desc: "WhatsApp, IG, web" },
  { href: "/marketing/whatsapp", label: "WA Campaigns", desc: "Templates & bulk send" },
  { href: "/crm/tasks", label: "Tasks", desc: "Team to-dos" },
  { href: "/crm/followups", label: "Follow-ups", desc: "Scheduled outreach" },
];

const COMMERCE_LINKS: NavLink[] = [
  { href: "/commerce/categories", label: "Categories" },
  { href: "/commerce/products", label: "Products" },
  { href: "/commerce/inventory", label: "Inventory" },
  { href: "/commerce/carts", label: "Carts" },
  { href: "/commerce/orders", label: "Orders" },
  { href: "/commerce/invoices", label: "Invoices" },
  { href: "/commerce/shipments", label: "Shipments" },
  { href: "/commerce/jobs", label: "Jobs" },
];

const AI_LINKS: NavLink[] = [
  { href: "/ai/chat", label: "AI Chat" },
  { href: "/ai/settings", label: "AI Settings" },
];

const AUTOMATION_LINKS: NavLink[] = [{ href: "/automation/workflows", label: "Workflows" }];
const INTEGRATION_LINKS: NavLink[] = [{ href: "/integrations", label: "Integrations" }];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function tenantInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "B";
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState<MeData | null>(null);

  useEffect(() => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    apiFetch<MeData>("/auth/me").then((result) => {
      if (!result.success || !result.data) {
        clearToken();
        router.push("/login");
        return;
      }
      setMe(result.data);
    });
  }, [router]);

  function handleLogout() {
    clearToken();
    router.push("/login");
  }

  if (!me) {
    return <main className={shared.loadingState}>Loading workspace…</main>;
  }

  function renderLinks(links: NavLink[]) {
    return links.map((link) => {
      const Icon = NAV_ICONS[link.href];
      return (
        <Link
          key={link.href}
          href={link.href}
          className={`${styles.sidebarLink} ${
            isActive(pathname, link.href) ? styles.sidebarLinkActive : ""
          }`}
        >
          {Icon && (
            <span className={styles.sidebarLinkIcon}>
              <Icon size={17} />
            </span>
          )}
          <span>{link.label}</span>
        </Link>
      );
    });
  }

  return (
    <div className={styles.dashboardLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarHeader}>
          <div className={styles.sidebarLogo}>{tenantInitial(me.tenant.name)}</div>
          <div className={styles.sidebarBrandText}>
            <div className={styles.sidebarBrandName}>{me.tenant.name}</div>
            <div className={styles.sidebarBrandSub}>AI Business Platform</div>
          </div>
        </div>

        <nav className={styles.sidebarNav}>
          <div className={styles.sidebarSection}>CRM</div>
          {renderLinks(CRM_LINKS)}
          <div className={styles.sidebarSection}>Commerce</div>
          {renderLinks(COMMERCE_LINKS)}
          <div className={styles.sidebarSection}>AI</div>
          {renderLinks(AI_LINKS)}
          <div className={styles.sidebarSection}>Automation</div>
          {renderLinks(AUTOMATION_LINKS)}
          <div className={styles.sidebarSection}>Integrations</div>
          {renderLinks(INTEGRATION_LINKS)}
        </nav>
      </aside>

      <div className={styles.mainArea}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <span className={styles.topBarGreeting}>Hello, {me.user.firstName}</span>
            <span className={styles.topBarRole}>{me.roles[0] ?? "Member"}</span>
          </div>
          <button className={shared.logoutBtn} onClick={handleLogout}>
            Sign out
          </button>
        </header>
        <div className={styles.pageContent}>{children}</div>
      </div>
    </div>
  );
}
