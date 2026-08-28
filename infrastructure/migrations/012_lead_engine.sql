-- Lead Engine: events audit trail for channel → lead pipeline

CREATE TABLE IF NOT EXISTS lead_events (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  lead_id CHAR(36) NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  source_channel VARCHAR(50) NULL,
  external_event_id VARCHAR(255) NULL,
  conversation_id CHAR(36) NULL,
  payload JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
  INDEX idx_lead_events_tenant_lead (tenant_id, lead_id),
  INDEX idx_lead_events_external (tenant_id, external_event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
