// Health controllers: the actual logic. Routes only map URL -> controller.

import type { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";

// GET /api/health
export function health(_req: Request, res: Response) {
  res.json({ ok: true });
}

// GET /api/health/db
export async function healthDb(_req: Request, res: Response) {
  const userCount = await prisma.user.count();
  res.json({ ok: true, userCount });
}
