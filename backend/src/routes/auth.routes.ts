// Auth routes: URL -> controller only, no logic here.
// Mounted in server.ts as app.use("/api/auth", authRouter).

import { Router } from "express";
import { syncUser } from "../controllers/auth.controller.js";

const authRouter = Router();

authRouter.post("/sync", syncUser);

export default authRouter;
