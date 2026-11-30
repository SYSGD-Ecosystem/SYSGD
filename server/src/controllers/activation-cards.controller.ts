import type { Request, Response } from "express";
import { getCurrentUserData } from "./users";
import { createActivationCardBatch, listActivationCardBatches, listActivationCards, redeemActivationCard } from "../services/activation-cards.service";

export const createAdminActivationBatch = async (req: Request, res: Response): Promise<void> => {
  const admin = getCurrentUserData(req);
  if (!admin) { res.status(401).json({ error: "No autorizado" }); return; }
  try {
    const body = req.body as { quantity?: number; tier?: "pro" | "vip"; durationMonths?: 1 | 3 | 12; faceValueCup?: number; affiliateUserId?: string | null };
    if (typeof body.quantity !== "number" || !body.tier || typeof body.durationMonths !== "number" || typeof body.faceValueCup !== "number") {
      res.status(400).json({ error: "Cantidad, plan, duración y valor nominal son obligatorios" }); return;
    }
    const result = await createActivationCardBatch(admin.id, { quantity: body.quantity, tier: body.tier, durationMonths: body.durationMonths, faceValueCup: body.faceValueCup, affiliateUserId: body.affiliateUserId ?? null });
    res.status(201).json(result);
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "No se pudo generar el lote" }); }
};

export const getAdminActivationBatches = async (_req: Request, res: Response): Promise<void> => {
  try { res.json({ batches: await listActivationCardBatches() }); }
  catch (error) { console.error("Error listando tarjetas:", error); res.status(500).json({ error: "No se pudieron obtener los lotes" }); }
};

export const getAdminActivationCards = async (req: Request, res: Response): Promise<void> => {
  const batchId = req.params.batchId;
  if (!batchId || Array.isArray(batchId)) { res.status(400).json({ error: "Lote no válido" }); return; }
  try { res.json({ cards: await listActivationCards(batchId) }); }
  catch (error) { console.error("Error listando tarjetas del lote:", error); res.status(500).json({ error: "No se pudieron obtener las tarjetas" }); }
};

export const redeemCurrentUserActivationCard = async (req: Request, res: Response): Promise<void> => {
  const user = getCurrentUserData(req);
  if (!user) { res.status(401).json({ error: "No autorizado" }); return; }
  const code = typeof req.body?.code === "string" ? req.body.code : "";
  if (!code.trim()) { res.status(400).json({ error: "Introduce el código de activación" }); return; }
  try { res.json({ message: "Plan activado correctamente", activation: await redeemActivationCard(user.id, code) }); }
  catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "No se pudo activar el código" }); }
};
