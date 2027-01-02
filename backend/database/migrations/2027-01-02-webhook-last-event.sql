ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS last_event_at TIMESTAMP;
ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS last_event_result VARCHAR(255);
