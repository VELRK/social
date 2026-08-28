-- Phase 8: Channel accounts, webhook idempotency

CREATE TABLE IF NOT EXISTS channel_accounts (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  channel ENUM('whatsapp', 'instagram', 'facebook', 'youtube', 'website', 'mobile', 'voice') NOT NULL,
  name VARCHAR(200) NOT NULL,
  status ENUM('active', 'inactive', 'pending') NOT NULL DEFAULT 'pending',
  external_account_id VARCHAR(255) NULL,
  widget_key VARCHAR(64) NULL,
  webhook_secret VARCHAR(255) NULL,
  config JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  UNIQUE KEY uk_channel_accounts_widget (widget_key),
  INDEX idx_channel_accounts_tenant (tenant_id),
  INDEX idx_channel_accounts_channel (tenant_id, channel, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS channel_webhook_events (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  channel_account_id CHAR(36) NOT NULL,
  external_event_id VARCHAR(255) NOT NULL,
  event_type VARCHAR(100) NOT NULL DEFAULT 'message',
  status ENUM('received', 'processed', 'ignored', 'failed') NOT NULL DEFAULT 'received',
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMP NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (channel_account_id) REFERENCES channel_accounts(id) ON DELETE CASCADE,
  UNIQUE KEY uk_channel_webhook_event (tenant_id, channel_account_id, external_event_id),
  INDEX idx_channel_webhook_events_account (channel_account_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO permissions (id, code, description) VALUES
  ('00000000-0000-4000-8000-000000000027', 'channels.read', 'View channel integrations'),
  ('00000000-0000-4000-8000-000000000028', 'channels.write', 'Configure channel integrations');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner' AND r.is_system = TRUE
  AND p.code IN ('channels.read', 'channels.write');
