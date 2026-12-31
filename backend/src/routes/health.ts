// Health routes. Mounted in server.ts as app.use("/health", healthRouter).

import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const healthRouter = Router();

healthRouter.get("/", (_req, res) => res.json({ ok: true }));

healthRouter.get("/db", async (_req, res) => {
  const userCount = await prisma.user.count();
  res.json({ ok: true, userCount });
});

export default healthRouter;
