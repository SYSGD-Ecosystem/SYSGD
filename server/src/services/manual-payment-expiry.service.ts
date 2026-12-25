import { pool } from "../db";
import { UserService } from "./userService";
import type { BillingData } from "../types/user";

const userService = new UserService();
const JOB_NAME = "manual_payment_grace_expiry";

/** Ejecuta la reconciliación como máximo una vez cada 24 horas y registra la última corrida. */
export const checkExpiredManualPaymentOrders = async (): Promise<void> => {
  const { rows: dueRows } = await pool.query<{ last_run_at: string | null }>(
    "SELECT last_run_at FROM service_job_runs WHERE job_name = $1",
    [JOB_NAME]
  );
  const lastRun = dueRows[0]?.last_run_at ? new Date(dueRows[0].last_run_at).getTime() : 0;
  if (lastRun && Date.now() - lastRun < 24 * 60 * 60 * 1000) {
    console.log("[billing-check] Revisión omitida; todavía no han pasado 24 horas.");
    return;
  }

  console.log("[billing-check] Revisando órdenes provisionales vencidas...");
  const { rows: expiredOrders } = await pool.query<{
    id: string;
    user_id: string;
    previous_billing: BillingData | null;
  }>(
    `SELECT id, user_id, previous_billing
       FROM manual_payment_orders
      WHERE status = 'provisional'
        AND grace_expires_at IS NOT NULL
        AND grace_expires_at <= NOW()
      ORDER BY grace_expires_at ASC`
  );

  for (const order of expiredOrders) {
    // La restauración es condicional: si el usuario ya recibió otro plan,
    // esta orden antigua no puede revocarlo.
    await userService.restorePlanFromManualOrder(order.user_id, order.id, order.previous_billing);
    await pool.query(
      `UPDATE manual_payment_orders
          SET status = 'expired',
              reviewed_at = NOW(),
              review_notes = COALESCE(review_notes, 'Vencimiento automático del período de gracia'),
              updated_at = NOW()
        WHERE id = $1 AND status = 'provisional'`,
      [order.id]
    );
  }

  await pool.query(
    `INSERT INTO service_job_runs (job_name, last_run_at)
     VALUES ($1, NOW())
     ON CONFLICT (job_name) DO UPDATE SET last_run_at = EXCLUDED.last_run_at`,
    [JOB_NAME]
  );
  console.log(`[billing-check] Revisión terminada. Órdenes vencidas procesadas: ${expiredOrders.length}`);
};
