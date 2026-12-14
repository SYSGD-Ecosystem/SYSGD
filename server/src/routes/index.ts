import { Router } from "express";
import users from "./users";
import organization from "./organizationChart";
import projects from "./projects.routes";
import task from "./tasks";
import invitations from "./invitations";
import members from "./members";
import ideas from "./ideas";
import notes from "./notes";
import authRoutes from "./auth.routes";
import generate from "./generate"; 
import qwen from "./qwen"; 
import gema from "./gema";
import openrouterai from "./openrouterai.routes";
import openrouter from "./openrouter"; // new route for OpenRouter Agent
import aiRoutes from "./ai"; // endpoint limpio: el cliente elige provider + model + systemPrompt
import docApi from "./api"; // existing large router with document-management endpoints
import chat  from "./chat";
import agents from "./agents";
import upload from "./upload";
import github from "./github.routes";
import taskConfig from "./task-config";
import tokenRoutes from "./tokens";
import cryptoPaymentRoutes from "./cryptoPayments.routes";
import manualPaymentRoutes from "./manual-payments.routes";
import veri from "./verification.routes";
import updates from "./updates.routes";
import timeEntries from "./time-entries";
import contLedger from "./cont-ledger";
import contWorkspaces from "./cont-workspaces";
import gctcpSpace from "./gctcp-space.routes";
import contTurnos from "./cont-turnos";
import accountingDocuments from "./accounting-documents.routes";
import nomenclators from "./nomenclators.routes";
import adminRoutes from "./admin.routes";
import supportRoutes from "./support.routes";
import statsRoutes from "./stats.routes";
import notificationsRoutes from "./notifications.routes";
import licenseRoutes from "./license.routes";
import activationCardRoutes from "./activation-cards.routes";
import apklisClaimRoutes from "./apklis-claims.routes";
import appReleasesRoutes from "./app-releases.routes";
import appCatalogRoutes from "./app-catalog.routes";
import blogRoutes from "./blog.routes";
import descubre from "./descubre";

const router = Router();

router.use("/users", users);
router.use("/organization", organization);
router.use("/projects", projects);
router.use("/tasks", task);
router.use("/invitations", invitations);
router.use("/members", members);
router.use("/generate", generate);
router.use("/qwen", qwen);
router.use("/gema", gema);
router.use("/openrouterai", openrouterai);
router.use("/openrouter", openrouter);
router.use("/ai", aiRoutes);
router.use("/ideas", ideas);
router.use("/", notes);
router.use("/auth", authRoutes);
router.use("/chat", chat);
router.use("/agents", agents);
router.use("/uploads", upload);
router.use("/upload", upload);
router.use("/github", github);
router.use('/tokens', tokenRoutes);
router.use('/crypto-payments', cryptoPaymentRoutes);
router.use("/manual-payments", manualPaymentRoutes);
router.use("/verification", veri);
router.use("/", taskConfig);
router.use("/time-entries", timeEntries);
router.use("/cont-ledger", contLedger);
router.use("/cont-workspaces", contWorkspaces);
router.use("/gctcp-space", gctcpSpace);
router.use("/cont-turnos", contTurnos);
router.use("/accounting-documents", accountingDocuments);
router.use("/nomenclators", nomenclators);
router.use("/admin", adminRoutes);
router.use("/admin/support", supportRoutes);

router.use(updates);
router.use(statsRoutes);
router.use(notificationsRoutes);
router.use("/licenses", licenseRoutes);
router.use("/activation-cards", activationCardRoutes);
router.use("/apklis-claims", apklisClaimRoutes);
router.use("/app-releases", appReleasesRoutes);
router.use("/apps", appCatalogRoutes);
router.use("/blog", blogRoutes);

router.use("/descubre", descubre);


// others (document registers, classification, etc.) remain in docApi
router.use(docApi);

export default router;
