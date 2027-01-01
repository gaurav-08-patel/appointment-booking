// Me routes: URL -> controller only, no logic here.
// Mounted in server.ts as app.use("/api/me", meRouter).

import { Router } from "express";
import { getMe, updateMe } from "../controllers/me.controller.js";

const meRouter = Router();

meRouter.get("/", getMe);
meRouter.patch("/", updateMe);

export default meRouter;
