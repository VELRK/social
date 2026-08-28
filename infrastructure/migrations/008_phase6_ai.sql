-- Phase 6: AI — sessions, messages, tool calls, decisions, tenant settings

CREATE TABLE IF NOT EXISTS tenant_ai_settings (
  tenant_id CHAR(36) PRIMARY KEY,
  provider ENUM('mock', 'openai', 'gemini', 'ollama') NOT NULL DEFAULT 'mock',
  model VARCHAR(100) NULL,
  system_prompt TEXT NULL,
  temperature DECIMAL(3, 2) NOT NULL DEFAULT 0.70,
  max_tokens INT NOT NULL DEFAULT 1024,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_sessions (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  conversation_id CHAR(36) NULL,
  customer_id CHAR(36) NULL,
  channel VARCHAR(50) NOT NULL DEFAULT 'dashboard',
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  context JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
  INDEX idx_ai_sessions_tenant (tenant_id),
  INDEX idx_ai_sessions_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_messages (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  session_id CHAR(36) NOT NULL,
  role ENUM('user', 'assistant', 'system', 'tool') NOT NULL,
  content TEXT NOT NULL,
  metadata JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (session_id) REFERENCES ai_sessions(id) ON DELETE CASCADE,
  INDEX idx_ai_messages_session (tenant_id, session_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_tool_calls (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  session_id CHAR(36) NOT NULL,
  message_id CHAR(36) NULL,
  tool_name VARCHAR(100) NOT NULL,
  arguments_json JSON NULL,
  result_summary TEXT NULL,
  status ENUM('pending', 'success', 'failed') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (session_id) REFERENCES ai_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (message_id) REFERENCES ai_messages(id) ON DELETE SET NULL,
  INDEX idx_ai_tool_calls_session (tenant_id, session_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_decisions (
  id CHAR(36) PRIMARY KEY,
  tenant_id CHAR(36) NOT NULL,
  session_id CHAR(36) NOT NULL,
  message_id CHAR(36) NULL,
  intent VARCHAR(100) NOT NULL,
  confidence DECIMAL(5, 4) NOT NULL,
  selected_tools JSON NULL,
  reasoning TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id),
  FOREIGN KEY (session_id) REFERENCES ai_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (message_id) REFERENCES ai_messages(id) ON DELETE SET NULL,
  INDEX idx_ai_decisions_session (tenant_id, session_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO permissions (id, code, description) VALUES
  ('00000000-0000-4000-8000-000000000025', 'ai.sessions.read', 'View AI sessions'),
  ('00000000-0000-4000-8000-000000000026', 'ai.sessions.write', 'Use AI chat sessions');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'Owner' AND r.is_system = TRUE
  AND p.code IN ('ai.sessions.read', 'ai.sessions.write');
