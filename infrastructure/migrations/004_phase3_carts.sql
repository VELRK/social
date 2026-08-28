-- Phase 3.4: Commerce Carts — carts, cart_items

CREATE TABLE IF NOT EXISTS carts (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  customer_id CHAR(36) NULL,
  conversation_id CHAR(36) NULL,
  status ENUM('active', 'abandoned', 'converted', 'expired') NOT NULL DEFAULT 'active',
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP NULL,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
  INDEX idx_carts_tenant (tenant_id),
  INDEX idx_carts_customer (tenant_id, customer_id),
  INDEX idx_carts_conversation (tenant_id, conversation_id),
  INDEX idx_carts_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  cart_id CHAR(36) NOT NULL,
  variant_id CHAR(36) NOT NULL,
  product_id CHAR(36) NOT NULL,
  product_name VARCHAR(300) NOT NULL,
  variant_name VARCHAR(200) NOT NULL,
  sku VARCHAR(100) NULL,
  quantity INT NOT NULL DEFAULT 1,
  unit_price DECIMAL(12, 2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id),
  FOREIGN KEY (product_id) REFERENCES products(id),
  UNIQUE KEY uk_cart_items_variant (cart_id, variant_id),
  INDEX idx_cart_items_tenant (tenant_id),
  INDEX idx_cart_items_cart (tenant_id, cart_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO permissions (id, code, description) VALUES
  ('00000000-0000-4000-8000-00000000001b', 'carts.read', 'View carts'),
  ('00000000-0000-4000-8000-00000000001c', 'carts.write', 'Create and update carts');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner' AND r.is_system = TRUE
  AND p.code IN ('carts.read', 'carts.write');
