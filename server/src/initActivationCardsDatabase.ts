import { pool } from "./db";

export async function initActivationCardsDatabase(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activation_card_batches (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      tier TEXT NOT NULL CHECK (tier IN ('pro', 'vip')),
      duration_months INTEGER NOT NULL CHECK (duration_months IN (1, 3, 12)),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 500),
      face_value_cup NUMERIC(12, 2) NOT NULL DEFAULT 0,
      affiliate_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS activation_cards (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      batch_id UUID NOT NULL REFERENCES activation_card_batches(id) ON DELETE CASCADE,
      code_hash TEXT NOT NULL UNIQUE,
      code_prefix TEXT NOT NULL,
      tier TEXT NOT NULL CHECK (tier IN ('pro', 'vip')),
      duration_months INTEGER NOT NULL CHECK (duration_months IN (1, 3, 12)),
      face_value_cup NUMERIC(12, 2) NOT NULL DEFAULT 0,
      affiliate_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'redeemed', 'revoked')),
      activated_by UUID REFERENCES users(id) ON DELETE SET NULL,
      redeemed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_activation_cards_batch ON activation_cards(batch_id);
    CREATE INDEX IF NOT EXISTS idx_activation_cards_status ON activation_cards(status);
    CREATE TABLE IF NOT EXISTS affiliate_referrals (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      affiliate_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      referred_user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      activation_card_id UUID REFERENCES activation_cards(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_affiliate_referrals_affiliate ON affiliate_referrals(affiliate_user_id);
  `);
}
