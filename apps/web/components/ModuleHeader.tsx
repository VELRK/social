import type { ReactNode } from "react";
import { NAV_ICONS } from "@/components/Icons";
import styles from "@/app/dashboard/dashboard.module.css";

interface ModuleHeaderProps {
  path: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

export function ModuleHeader({ path, title, subtitle, children }: ModuleHeaderProps) {
  const Icon = NAV_ICONS[path];
  return (
    <div className={styles.pageHeader}>
      <div className={styles.pageHeaderMain}>
        {Icon && (
          <div className={styles.pageHeaderIcon}>
            <Icon size={24} />
          </div>
        )}
        <div>
          <h1>{title}</h1>
          {subtitle ? <p className={styles.pageHeaderSub}>{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </div>
  );
}
