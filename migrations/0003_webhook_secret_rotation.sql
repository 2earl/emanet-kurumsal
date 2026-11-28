-- A webhook's signing secret can be replaced without missing events: for a day after a new one is
-- made, each request is signed with both (two v1 values), so a receiver can switch when it likes.
-- The last four characters tell secrets apart on the page; the secret itself is never shown again.
ALTER TABLE webhooks ADD COLUMN secret_hint TEXT;
ALTER TABLE webhooks ADD COLUMN secret_set_at INTEGER;
ALTER TABLE webhooks ADD COLUMN previous_secret_enc TEXT;
ALTER TABLE webhooks ADD COLUMN previous_until INTEGER;
UPDATE webhooks SET secret_set_at = created_at WHERE secret_set_at IS NULL;
