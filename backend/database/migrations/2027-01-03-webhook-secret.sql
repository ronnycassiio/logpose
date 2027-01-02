ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS signing_secret TEXT;
ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS signature_ok BOOLEAN;
ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS signature_verified_at TIMESTAMP;
