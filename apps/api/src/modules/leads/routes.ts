import { Router } from "express";
import { LeadController } from "./controller.js";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";

const controller = new LeadController();

export const leadRoutes = Router();
leadRoutes.use(authenticate, tenantScope);
leadRoutes.get("/", requirePermission("leads.read"), controller.list);
leadRoutes.get("/sources", requirePermission("leads.read"), controller.listSources);
leadRoutes.post("/sources", requirePermission("leads.write"), controller.createSource);
leadRoutes.get("/:id", requirePermission("leads.read"), controller.get);
leadRoutes.post("/", requirePermission("leads.write"), controller.create);
leadRoutes.patch("/:id", requirePermission("leads.write"), controller.update);
