// Provider routes: URL -> controller mapping only.

import { Router } from "express";
import {
  setupProvider,
  getProviderProfile,
  updateProviderProfile,
} from "../controllers/provider.controller.js";

const router = Router();

router.post("/setup", setupProvider);
router.get("/profile", getProviderProfile);
router.patch("/profile", updateProviderProfile);

export default router;
