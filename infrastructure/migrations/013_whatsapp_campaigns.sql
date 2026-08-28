-- WhatsApp message templates & campaigns

CREATE TABLE IF NOT EXISTS message_templates (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  channel ENUM('whatsapp', 'instagram', 'facebook', 'youtube', 'website', 'mobile', 'voice') NOT NULL DEFAULT 'whatsapp',
  name VARCHAR(120) NOT NULL,
  meta_template_name VARCHAR(120) NOT NULL,
  language CHAR(10) NOT NULL DEFAULT 'en',
  category ENUM('MARKETING', 'UTILITY', 'AUTHENTICATION') NOT NULL DEFAULT 'UTILITY',
  status ENUM('draft', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  header_text VARCHAR(255) NULL,
  body_text TEXT NOT NULL,
  footer_text VARCHAR(255) NULL,
  variables JSON NULL,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  UNIQUE KEY uk_message_templates_name (tenant_id, meta_template_name, language),
  INDEX idx_message_templates_tenant (tenant_id, channel, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaigns (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  channel_account_id CHAR(36) NULL,
  template_id CHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  status ENUM('draft', 'scheduled', 'running', 'completed', 'cancelled', 'failed') NOT NULL DEFAULT 'draft',
  audience_type ENUM('all_customers', 'leads', 'manual') NOT NULL DEFAULT 'all_customers',
  scheduled_at TIMESTAMP NULL,
  started_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  total_recipients INT NOT NULL DEFAULT 0,
  sent_count INT NOT NULL DEFAULT 0,
  delivered_count INT NOT NULL DEFAULT 0,
  read_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (channel_account_id) REFERENCES channel_accounts(id) ON DELETE SET NULL,
  FOREIGN KEY (template_id) REFERENCES message_templates(id),
  INDEX idx_campaigns_tenant (tenant_id, status),
  INDEX idx_campaigns_scheduled (tenant_id, scheduled_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS campaign_recipients (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  campaign_id CHAR(36) NOT NULL,
  customer_id CHAR(36) NULL,
  phone VARCHAR(30) NOT NULL,
  recipient_name VARCHAR(200) NULL,
  variables JSON NULL,
  status ENUM('pending', 'sent', 'delivered', 'read', 'failed') NOT NULL DEFAULT 'pending',
  external_message_id VARCHAR(255) NULL,
  error_message TEXT NULL,
  sent_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  read_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  INDEX idx_campaign_recipients_campaign (tenant_id, campaign_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
