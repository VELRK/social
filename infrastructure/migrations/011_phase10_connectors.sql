-- Phase 10: External connectors — integrations, commerce mode

ALTER TABLE business_profiles
  ADD COLUMN commerce_mode ENUM('native', 'connected') NOT NULL DEFAULT 'native' AFTER currency,
  ADD COLUMN active_integration_id CHAR(36) NULL AFTER commerce_mode;

CREATE TABLE IF NOT EXISTS integrations (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  provider ENUM('shopify', 'woocommerce', 'external_crm', 'gym_software', 'custom_api') NOT NULL,
  name VARCHAR(200) NOT NULL,
  status ENUM('active', 'inactive', 'error') NOT NULL DEFAULT 'inactive',
  config JSON NULL,
  credentials JSON NULL,
  last_synced_at TIMESTAMP NULL,
  last_error TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  INDEX idx_integrations_tenant (tenant_id),
  INDEX idx_integrations_provider (tenant_id, provider, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE business_profiles
  ADD CONSTRAINT fk_business_profiles_integration
  FOREIGN KEY (active_integration_id) REFERENCES integrations(id) ON DELETE SET NULL;

INSERT IGNORE INTO permissions (id, code, description) VALUES
  ('00000000-0000-4000-8000-00000000002b', 'integrations.read', 'View external integrations'),
  ('00000000-0000-4000-8000-00000000002c', 'integrations.write', 'Manage external integrations');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner' AND r.is_system = TRUE
  AND p.code IN ('integrations.read', 'integrations.write');
