import { pool } from "./db";

/**
 * Migración idempotente: conserva una copia del billing previo cuando una
 * orden se activa provisionalmente, para poder restaurarlo si luego se rechaza.
 */
export async function initManualPaymentDatabase(): Promise<void> {
  await pool.query(`
    ALTER TABLE manual_payment_orders
    ADD COLUMN IF NOT EXISTS previous_billing JSONB;
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS service_job_runs (
      job_name TEXT PRIMARY KEY,
      last_run_at TIMESTAMPTZ NOT NULL
    );
  `);
}
