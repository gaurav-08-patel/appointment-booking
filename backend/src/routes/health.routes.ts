// Health routes: URL -> controller only, no logic here.
// Mounted in server.ts as app.use("/api/health", healthRouter).

import { Router } from "express";
import { health, healthDb } from "../controllers/health.controller.js";

const healthRouter = Router();

healthRouter.get("/", health);
healthRouter.get("/db", healthDb);

export default healthRouter;
