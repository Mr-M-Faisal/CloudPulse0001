import { Router } from "express";
import { getIncident, listIncidents } from "../controllers/incident.controller";
import { requireAuth } from "../middleware/auth.middleware";

export const incidentRouter = Router();
incidentRouter.use(requireAuth);
incidentRouter.get("/", listIncidents);
incidentRouter.get("/:id", getIncident);
