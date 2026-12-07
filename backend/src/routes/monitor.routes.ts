import { Router } from "express";
import { monitorHistory } from "../controllers/history.controller";
import { createMonitor, deleteMonitor, getMonitor, listMonitors, pauseMonitor, resumeMonitor, updateMonitor } from "../controllers/monitor.controller";
import { requireAuth } from "../middleware/auth.middleware";

export const monitorRouter = Router();
monitorRouter.use(requireAuth);
monitorRouter.post("/", createMonitor);
monitorRouter.get("/", listMonitors);
monitorRouter.get("/:id/history", monitorHistory);
monitorRouter.get("/:id", getMonitor);
monitorRouter.patch("/:id", updateMonitor);
monitorRouter.delete("/:id", deleteMonitor);
monitorRouter.post("/:id/pause", pauseMonitor);
monitorRouter.post("/:id/resume", resumeMonitor);
