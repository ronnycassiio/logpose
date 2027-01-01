ALTER TABLE facebook_accounts ADD COLUMN IF NOT EXISTS meta_profile_id VARCHAR(100) REFERENCES meta_profiles(id);
CREATE INDEX IF NOT EXISTS ix_facebook_accounts_meta_profile_id ON facebook_accounts(meta_profile_id);
