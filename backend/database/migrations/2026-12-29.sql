ALTER TABLE facebook_accounts ALTER COLUMN access_token TYPE TEXT;
ALTER TABLE gemini_accounts ALTER COLUMN api_key TYPE TEXT;
ALTER TABLE stripe_accounts ALTER COLUMN api_key TYPE TEXT;
ALTER TABLE vturb_accounts ALTER COLUMN api_key TYPE TEXT;
ALTER TABLE webhook_endpoints ADD COLUMN IF NOT EXISTS delivery_token TEXT;
