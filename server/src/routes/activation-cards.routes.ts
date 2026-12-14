import { Router } from "express";
import { isAuthenticated } from "../middlewares/auth-jwt";
import { isAdmin } from "../middlewares/auth";
import { createAdminActivationBatch, getAdminActivationBatches, getAdminActivationCards, redeemCurrentUserActivationCard } from "../controllers/activation-cards.controller";

const router = Router();
router.post("/redeem", isAuthenticated, redeemCurrentUserActivationCard);
router.get("/admin/batches", isAuthenticated, isAdmin, getAdminActivationBatches);
router.post("/admin/batches", isAuthenticated, isAdmin, createAdminActivationBatch);
router.get("/admin/batches/:batchId/cards", isAuthenticated, isAdmin, getAdminActivationCards);
export default router;
