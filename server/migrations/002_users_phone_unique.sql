-- One phone → one user (SaaS boss / miniprogram bind)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_unique
  ON users(phone)
  WHERE phone IS NOT NULL AND phone != '';
