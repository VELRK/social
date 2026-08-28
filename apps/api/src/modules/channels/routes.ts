import { Router } from "express";
import { authenticate, requirePermission } from "../../app/middleware/auth.js";
import { tenantScope } from "../../app/middleware/tenant-scope.js";
import { ChannelController } from "./controller.js";

const controller = new ChannelController();

export const channelRoutes = Router();
channelRoutes.use(authenticate, tenantScope);

channelRoutes.get("/", requirePermission("channels.read"), controller.list);
channelRoutes.get("/meta/env", requirePermission("channels.read"), controller.metaEnvStatus);
channelRoutes.post("/meta/connect-from-env", requirePermission("channels.write"), controller.connectFromEnv);
channelRoutes.get("/:id", requirePermission("channels.read"), controller.get);
channelRoutes.post("/", requirePermission("channels.write"), controller.create);
channelRoutes.patch("/:id", requirePermission("channels.write"), controller.update);
