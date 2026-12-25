import { createHash, randomBytes } from "node:crypto";
import { pool } from "../db";
import { activatePlanBilling, normalizeBillingState } from "./billing-credits.service";

export type ActivationTier = "pro" | "vip";
export type ActivationDuration = 1 | 3 | 12;

const normalizeCode = (code: string): string => code.trim().toUpperCase().replace(/\s+/g, "");
const hashCode = (code: string): string => createHash("sha256").update(normalizeCode(code)).digest("hex");
const createCode = (): string => {
  const raw = randomBytes(9).toString("hex").toUpperCase();
  return `SYSGD-${raw.slice(0, 6)}-${raw.slice(6, 12)}-${raw.slice(12, 18)}`;
};

export interface CreateActivationBatchInput {
  quantity: number;
  tier: ActivationTier;
  durationMonths: ActivationDuration;
  faceValueCup: number;
  affiliateUserId?: string | null;
}

export const createActivationCardBatch = async (createdBy: string, input: CreateActivationBatchInput) => {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 500) throw new Error("La cantidad debe estar entre 1 y 500");
  if (!["pro", "vip"].includes(input.tier)) throw new Error("Plan no válido");
  if (![1, 3, 12].includes(input.durationMonths)) throw new Error("Duración no válida");
  if (!Number.isFinite(input.faceValueCup) || input.faceValueCup < 0) throw new Error("El valor nominal debe ser igual o mayor que cero");
  if (input.affiliateUserId) {
    const affiliate = await pool.query("SELECT id FROM users WHERE id = $1", [input.affiliateUserId]);
    if (affiliate.rows.length === 0) throw new Error("No existe el usuario afiliado indicado");
  }
  const client = await pool.connect();
  const codes: string[] = [];
  try {
    await client.query("BEGIN");
    const batch = await client.query<{ id: string }>("INSERT INTO activation_card_batches (created_by, tier, duration_months, quantity, face_value_cup, affiliate_user_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id", [createdBy, input.tier, input.durationMonths, input.quantity, input.faceValueCup, input.affiliateUserId ?? null]);
    for (let index = 0; index < input.quantity; index += 1) {
      const code = createCode();
      codes.push(code);
      await client.query("INSERT INTO activation_cards (batch_id, code_hash, code_prefix, tier, duration_months, face_value_cup, affiliate_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7)", [batch.rows[0].id, hashCode(code), code.slice(0, 11), input.tier, input.durationMonths, input.faceValueCup, input.affiliateUserId ?? null]);
    }
    await client.query("COMMIT");
    return { batchId: batch.rows[0].id, codes };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
};

export const listActivationCardBatches = async () => {
  const result = await pool.query("SELECT b.id, b.tier, b.duration_months, b.quantity, b.face_value_cup, b.affiliate_user_id, u.name AS affiliate_name, u.email AS affiliate_email, b.created_at, COUNT(c.id)::int AS total_cards, COUNT(c.id) FILTER (WHERE c.status = 'available')::int AS available_cards, COUNT(c.id) FILTER (WHERE c.status = 'redeemed')::int AS redeemed_cards FROM activation_card_batches b LEFT JOIN users u ON u.id = b.affiliate_user_id LEFT JOIN activation_cards c ON c.batch_id = b.id GROUP BY b.id, u.name, u.email ORDER BY b.created_at DESC");
  return result.rows;
};

export const listActivationCards = async (batchId: string) => {
  const result = await pool.query("SELECT c.id, c.code_prefix, c.tier, c.duration_months, c.face_value_cup, c.status, c.redeemed_at, u.name AS redeemed_by_name, u.email AS redeemed_by_email FROM activation_cards c LEFT JOIN users u ON u.id = c.activated_by WHERE c.batch_id = $1 ORDER BY c.created_at ASC", [batchId]);
  return result.rows;
};

export const redeemActivationCard = async (userId: string, rawCode: string) => {
  const code = normalizeCode(rawCode);
  if (!/^SYSGD-[A-F0-9]{6}-[A-F0-9]{6}-[A-F0-9]{6}$/.test(code)) throw new Error("El código no tiene un formato válido");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const cardResult = await client.query<{ id: string; tier: ActivationTier; duration_months: ActivationDuration; affiliate_user_id: string | null; status: string }>("SELECT id, tier, duration_months, affiliate_user_id, status FROM activation_cards WHERE code_hash = $1 FOR UPDATE", [hashCode(code)]);
    if (cardResult.rows.length === 0) throw new Error("El código no existe o no es válido");
    const card = cardResult.rows[0];
    if (card.status !== "available") throw new Error("Este código ya fue utilizado o está anulado");
    if (card.affiliate_user_id === userId) throw new Error("No puedes activar una tarjeta que tienes asignada para distribuir");
    const userResult = await client.query<{ user_data: { billing?: unknown } | null }>("SELECT user_data FROM users WHERE id = $1 FOR UPDATE", [userId]);
    if (userResult.rows.length === 0) throw new Error("Usuario no encontrado");
    const currentBilling = normalizeBillingState(userResult.rows[0].user_data?.billing);
    const currentExpiry = currentBilling.plan_validity?.expires_at;
    const now = new Date();
    const activationStart = currentBilling.tier === card.tier && currentExpiry && new Date(currentExpiry).getTime() > now.getTime()
      ? new Date(currentExpiry)
      : now;
    const billing = activatePlanBilling(currentBilling, card.tier, card.duration_months, activationStart);
    if (billing.plan_validity) {
      billing.plan_validity = {
        ...billing.plan_validity,
        source: "activation_card",
        order_id: null,
      };
    }
    await client.query("UPDATE users SET user_data = jsonb_set(COALESCE(user_data, '{}'::jsonb), '{billing}', $1::jsonb) WHERE id = $2", [JSON.stringify(billing), userId]);
    await client.query("UPDATE activation_cards SET status = 'redeemed', activated_by = $1, redeemed_at = NOW() WHERE id = $2", [userId, card.id]);
    if (card.affiliate_user_id) await client.query("INSERT INTO affiliate_referrals (affiliate_user_id, referred_user_id, activation_card_id) VALUES ($1,$2,$3) ON CONFLICT (referred_user_id) DO NOTHING", [card.affiliate_user_id, userId, card.id]);
    await client.query("COMMIT");
    return { tier: card.tier, durationMonths: card.duration_months, expiresAt: billing.plan_validity?.expires_at ?? null };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
};
