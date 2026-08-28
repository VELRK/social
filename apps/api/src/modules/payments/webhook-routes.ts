import { Router } from "express";
import { PaymentWebhookController } from "./controller.js";

const controller = new PaymentWebhookController();

export const paymentWebhookRoutes = Router();
paymentWebhookRoutes.post("/:provider", controller.handle);
