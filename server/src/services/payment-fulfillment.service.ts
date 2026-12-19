import { pool } from "../db";
import { isValidTier, TIER_CREDITS, TIER_LIMITS } from "../utils/billing";
import { activatePlanBilling, maybeRenewPlanCredits, normalizeBillingState } from "./billing-credits.service";

interface PaymentOrderRecord {
	order_id: string;
	user_id: string;
	product_id: string;
}

interface PaymentEventPayload {
	orderId: string;
	productId: string;
	amount: bigint;
	txHash: string;
}

const parsePlanProduct = (
	productId: string,
): { tier: "pro" | "vip"; period: "monthly" | "yearly" } | null => {
	const normalized = productId.trim().toLowerCase();
	if (!normalized.startsWith("plan_")) return null;

	const parts = normalized.split("_");
	if (parts.length < 3) return null;

	const tier = parts[1];
	const period = parts[2];

	if (!isValidTier(tier)) return null;
	if (period !== "monthly" && period !== "yearly") return null;
	if (tier === "free") return null;

	return { tier, period };
};

const parseCreditsProduct = (productId: string): number | null => {
	const normalized = productId.trim().toLowerCase();
	if (!normalized.startsWith("credits_")) return null;
	const value = Number.parseInt(normalized.split("_")[1] ?? "", 10);
	if (!Number.isFinite(value) || value <= 0) return null;
	return value;
};

export const fulfillOrderIfNeeded = async (
	order: PaymentOrderRecord,
): Promise<{ fulfilled: boolean; reason?: string }> => {
	const client = await pool.connect();
	try {
		await client.query("BEGIN");

		const existing = await client.query<{ order_id: string }>(
			"SELECT order_id FROM crypto_payment_fulfillments WHERE order_id = $1",
			[order.order_id],
		);
		if (existing.rows.length > 0) {
			await client.query("COMMIT");
			return { fulfilled: false, reason: "already_fulfilled" };
		}

		const userRows = await client.query<{ user_data: { billing?: unknown } }>(
			"SELECT user_data FROM users WHERE id = $1 FOR UPDATE",
			[order.user_id],
		);
		if (userRows.rows.length === 0) {
			throw new Error("Usuario no encontrado para cumplimiento de orden");
		}

		const currentBilling = maybeRenewPlanCredits(
			normalizeBillingState(userRows.rows[0].user_data?.billing),
		);

		const credits = parseCreditsProduct(order.product_id);
		if (credits !== null) {
			currentBilling.purchased_credits += credits;
		} else {
			const plan = parsePlanProduct(order.product_id);
			if (!plan) {
				throw new Error(`Producto no soportado: ${order.product_id}`);
			}

			const durationMonths = plan.period === "monthly" ? 1 : 12;
			const activatedBilling = activatePlanBilling(
				currentBilling,
				plan.tier,
				durationMonths,
			);
			currentBilling.tier = activatedBilling.tier;
			currentBilling.plan_credits = activatedBilling.plan_credits;
			currentBilling.limits = activatedBilling.limits;
			currentBilling.ai_task_credits = activatedBilling.ai_task_credits;
			currentBilling.billing_cycle = activatedBilling.billing_cycle;
			currentBilling.plan_validity = activatedBilling.plan_validity
				? { ...activatedBilling.plan_validity, source: "purchase", order_id: null }
				: activatedBilling.plan_validity;
		}

		const normalizedAfter = normalizeBillingState(currentBilling);
		await client.query(
			`UPDATE users
			 SET user_data = jsonb_set(COALESCE(user_data, '{}'::jsonb), '{billing}', $1::jsonb)
			 WHERE id = $2`,
			[JSON.stringify(normalizedAfter), order.user_id],
		);

		await client.query(
			`INSERT INTO crypto_payment_fulfillments (order_id, user_id, product_id)
			 VALUES ($1, $2, $3)`,
			[order.order_id, order.user_id, order.product_id],
		);

		await client.query("COMMIT");
		return { fulfilled: true };
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
};

export async function handlePaymentEvent(evento: PaymentEventPayload) {
	const { rows } = await pool.query(
		"SELECT * FROM crypto_payment_orders WHERE order_id = $1",
		[evento.orderId],
	);
	const order = rows[0];

	if (!order) return;
	if (order.status !== "pending") return;

	if (order.product_id !== evento.productId) {
		await pool.query(
			"UPDATE crypto_payment_orders SET status = 'failed' WHERE order_id = $1",
			[evento.orderId],
		);
		console.error("FRAUDE: productId no coincide", evento.orderId);
		return;
	}

	const dbAmountAsStored = BigInt(Math.round(Number(order.amount)));
	const dbAmountScaled = BigInt(Math.round(Number(order.amount) * 1_000_000));
	const eventAmount = BigInt(evento.amount);
	if (eventAmount !== dbAmountAsStored && eventAmount !== dbAmountScaled) {
		await pool.query(
			"UPDATE crypto_payment_orders SET status = 'failed' WHERE order_id = $1",
			[evento.orderId],
		);
		console.error("FRAUDE: amount manipulado", evento.orderId);
		return;
	}

	await fulfillOrderIfNeeded({
		order_id: order.order_id,
		user_id: order.user_id,
		product_id: order.product_id,
	});

	await pool.query(
		"UPDATE crypto_payment_orders SET status = 'completed', tx_hash = $1, completed_at = NOW() WHERE order_id = $2",
		[evento.txHash, evento.orderId],
	);
}
