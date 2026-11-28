-- API keys are login.2earl.com service accounts now (src/keys.ts). Kurumsal's own keys (emk_…)
-- are gone; no partner was using them (no customer yet, 2026-11-29).
DROP INDEX IF EXISTS api_keys_org;
DROP TABLE IF EXISTS api_keys;
