-- Phase 4: Payments — payments, payment_transactions, payment_webhooks

CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  order_id CHAR(36) NOT NULL,
  customer_id CHAR(36) NULL,
  provider VARCHAR(50) NOT NULL DEFAULT 'mock',
  provider_payment_id VARCHAR(255) NULL,
  amount DECIMAL(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM(
    'pending', 'processing', 'succeeded', 'failed', 'cancelled', 'refunded'
  ) NOT NULL DEFAULT 'pending',
  payment_link_url TEXT NULL,
  idempotency_key VARCHAR(100) NOT NULL,
  metadata JSON NULL,
  expires_at TIMESTAMP NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (order_id) REFERENCES orders(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  UNIQUE KEY uk_payments_idempotency (tenant_id, idempotency_key),
  INDEX idx_payments_tenant (tenant_id),
  INDEX idx_payments_order (tenant_id, order_id),
  INDEX idx_payments_status (tenant_id, status),
  INDEX idx_payments_provider (tenant_id, provider, provider_payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  payment_id CHAR(36) NOT NULL,
  type ENUM('charge', 'refund', 'capture') NOT NULL DEFAULT 'charge',
  amount DECIMAL(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status ENUM('pending', 'succeeded', 'failed') NOT NULL DEFAULT 'pending',
  provider_transaction_id VARCHAR(255) NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  INDEX idx_payment_transactions_tenant (tenant_id),
  INDEX idx_payment_transactions_payment (tenant_id, payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_webhooks (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  provider VARCHAR(50) NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  provider_event_id VARCHAR(255) NOT NULL,
  payment_id CHAR(36) NULL,
  payload JSON NOT NULL,
  signature VARCHAR(500) NULL,
  status ENUM('received', 'processed', 'failed', 'ignored') NOT NULL DEFAULT 'received',
  processed_at TIMESTAMP NULL,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
  UNIQUE KEY uk_payment_webhooks_event (provider, provider_event_id),
  INDEX idx_payment_webhooks_tenant (tenant_id),
  INDEX idx_payment_webhooks_payment (tenant_id, payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO permissions (id, code, description) VALUES
  ('00000000-0000-4000-8000-00000000001d', 'payments.read', 'View payments'),
  ('00000000-0000-4000-8000-00000000001e', 'payments.write', 'Create and manage payments');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner' AND r.is_system = TRUE
  AND p.code IN ('payments.read', 'payments.write');
