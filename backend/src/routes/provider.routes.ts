// Provider routes: URL -> controller mapping only.

import { Router } from "express";
import { setupProvider } from "../controllers/provider.controller.js";

const router = Router();

router.post("/setup", setupProvider);

export default router;
