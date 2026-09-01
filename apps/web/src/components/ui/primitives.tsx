'use client';

export function PermissionGate({
  permission,
  can,
  children,
}: {
  permission: string;
  can: (permission: string) => boolean;
  children: React.ReactNode;
}) {
  if (!can(permission)) return null;
  return <>{children}</>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    DRAFT: 'badge-warning',
    ARCHIVED: 'badge-muted',
    ACTIVE: 'badge-success',
    INACTIVE: 'badge-muted',
    PENDING: 'badge-warning',
    LOCKED: 'badge-danger',
    SUSPENDED: 'badge-danger',
    CANCELLED: 'badge-muted',
    CONFIRMED: 'badge-success',
    PROCESSING: 'badge-warning',
    PACKED: 'badge-warning',
    SHIPPED: 'badge-success',
    OUT_FOR_DELIVERY: 'badge-warning',
    DELIVERED: 'badge-success',
    REFUNDED: 'badge-muted',
    RETURNED: 'badge-muted',
    RETURN_REQUESTED: 'badge-warning',
    AUTHORIZED: 'badge-warning',
    FAILED: 'badge-danger',
    PARTIALLY_REFUNDED: 'badge-warning',
    TRIALING: 'badge-warning',
    PAST_DUE: 'badge-danger',
    EXPIRED: 'badge-muted',
    OPEN: 'badge-warning',
    VOID: 'badge-muted',
    PAID: 'badge-success',
    RUNNING: 'badge-warning',
    COMPLETED: 'badge-success',
    APPROVED: 'badge-success',
    REJECTED: 'badge-danger',
    QUEUED: 'badge-warning',
    READ: 'badge-success',
    PAUSED: 'badge-muted',
    CLICK: 'badge-success',
    REPLY: 'badge-warning',
    BUTTON: 'badge-warning',
    PAYMENT: 'badge-success',
    ORDER: 'badge-success',
    SALE: 'badge-success',
    PURCHASE: 'badge-success',
    ADJUSTMENT: 'badge-warning',
    DAMAGE: 'badge-danger',
    RETURN: 'badge-warning',
    CANCELLED_ORDER: 'badge-muted',
    TRANSFER_IN: 'badge-success',
    TRANSFER_OUT: 'badge-warning',
    LOW: 'badge-warning',
  };
  return <span className={`badge ${map[status] ?? 'badge-muted'}`}>{status.replaceAll('_', ' ')}</span>;
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return <div className="state card">{label}</div>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="state card">
      <strong>{title}</strong>
      {hint ? <p>{hint}</p> : null}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="state card">
      <strong>Something went wrong</strong>
      <p>{message}</p>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions}
    </div>
  );
}

export function IconTip({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <span className="icon-btn-wrap" data-tip={label}>
      {children}
    </span>
  );
}
