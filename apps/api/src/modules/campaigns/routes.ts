import { Router } from "express";
import { CampaignController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new CampaignController();

export const campaignRoutes = Router();
campaignRoutes.use(authenticate, tenantScope);

campaignRoutes.get("/templates", requirePermission("channels.read"), controller.listTemplates);
campaignRoutes.post("/templates", requirePermission("channels.write"), controller.createTemplate);
campaignRoutes.post("/templates/seed-basic", requirePermission("channels.write"), controller.seedBasicTemplates);

campaignRoutes.get("/", requirePermission("channels.read"), controller.listCampaigns);
campaignRoutes.get("/:id", requirePermission("channels.read"), controller.getCampaign);
campaignRoutes.post("/", requirePermission("channels.write"), controller.createCampaign);
campaignRoutes.post("/:id/send", requirePermission("channels.write"), controller.sendCampaign);
