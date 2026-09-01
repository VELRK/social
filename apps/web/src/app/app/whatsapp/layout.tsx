'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/app/whatsapp', label: 'Connection' },
  { href: '/app/whatsapp/templates', label: 'Templates' },
  { href: '/app/whatsapp/campaigns', label: 'Campaigns' },
  { href: '/app/whatsapp/conversions', label: 'Conversions' },
];

export default function WhatsAppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div>
      <nav className="tabs">
        {TABS.map((tab) => {
          const active = tab.href === '/app/whatsapp' ? pathname === tab.href : pathname.startsWith(tab.href);
          return (
            <Link key={tab.href} href={tab.href} className={`tab${active ? ' active' : ''}`}>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </div>
  );
}
