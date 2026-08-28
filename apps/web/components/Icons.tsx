import type { FC, SVGProps } from "react";

type IconProps = { size?: number; className?: string };

function base(size: number, className?: string) {
  return { width: size, height: size, className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
}

export function IconDashboard({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  );
}

export function IconUsers({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function IconLead({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 2v4" />
      <path d="M12 18v4" />
      <path d="m4.93 4.93 2.83 2.83" />
      <path d="m16.24 16.24 2.83 2.83" />
      <path d="M2 12h4" />
      <path d="M18 12h4" />
      <circle cx="12" cy="12" r="4" />
    </svg>
  );
}

export function IconChat({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function IconChannel({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
  );
}

export function IconTask({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

export function IconCalendar({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

export function IconBox({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12" />
    </svg>
  );
}

export function IconTag({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function IconCart({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  );
}

export function IconOrder({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
    </svg>
  );
}

export function IconInvoice({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 2v20l4-2 4 2 4-2 4 2V2l-4 2-4-2-4 2z" />
      <path d="M8 10h8M8 14h5" />
    </svg>
  );
}

export function IconTruck({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
      <path d="M15 18H9" />
      <path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" />
      <circle cx="17" cy="18" r="2" />
      <circle cx="7" cy="18" r="2" />
    </svg>
  );
}

export function IconSpark({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3l1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5z" />
      <path d="M19 3v3M19 3h-3" />
    </svg>
  );
}

export function IconWorkflow({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="6" cy="6" r="3" />
      <circle cx="18" cy="12" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.5 7.5 15.5 10.5M8.5 16.5 15.5 13.5" />
    </svg>
  );
}

export function IconPlug({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 22v-5" />
      <path d="M9 8V2M15 8V2" />
      <path d="M18 8v4a6 6 0 0 1-12 0V8z" />
    </svg>
  );
}

export function IconTrend({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M23 6l-9.5 9.5-5-5L1 18" />
      <path d="M17 6h6v6" />
    </svg>
  );
}

export function IconRupee({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M6 3h12M6 8h12M6 8c0 4 4 6 8 6M10 21V8" />
    </svg>
  );
}

export function IconMegaphone({ size = 18, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 11v2a4 4 0 0 0 4 4h1" />
      <path d="M7 11V7a5 5 0 0 1 10 0v8a5 5 0 0 1-10 0v-1" />
      <path d="M17 8h4l-3 4 3 4h-4" />
    </svg>
  );
}

export const NAV_ICONS: Record<string, FC<IconProps>> = {
  "/dashboard": IconDashboard,
  "/crm/customers": IconUsers,
  "/crm/leads": IconLead,
  "/crm/conversations": IconChat,
  "/channels": IconChannel,
  "/marketing/whatsapp": IconMegaphone,
  "/crm/tasks": IconTask,
  "/crm/followups": IconCalendar,
  "/commerce/categories": IconTag,
  "/commerce/products": IconBox,
  "/commerce/inventory": IconBox,
  "/commerce/carts": IconCart,
  "/commerce/orders": IconOrder,
  "/commerce/invoices": IconInvoice,
  "/commerce/shipments": IconTruck,
  "/commerce/jobs": IconWorkflow,
  "/ai/chat": IconSpark,
  "/ai/settings": IconSpark,
  "/automation/workflows": IconWorkflow,
  "/integrations": IconPlug,
};
