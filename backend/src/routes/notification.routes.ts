import { Router } from "express";
import { getNotificationSettings, updateNotificationSettings } from "../controllers/notification.controller";
import { requireAuth } from "../middleware/auth.middleware";

export const notificationRouter = Router();
notificationRouter.use(requireAuth);
notificationRouter.get("/settings", getNotificationSettings);
notificationRouter.patch("/settings", updateNotificationSettings);
