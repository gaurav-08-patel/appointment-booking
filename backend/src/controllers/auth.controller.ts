// Auth controllers: the actual logic. Routes only map URL -> controller.

import type { Request, Response } from "express";
import { getAuth } from "@clerk/express";
import { prisma } from "../lib/prisma.js";

// POST /api/auth/sync
// Copy the logged-in Clerk user into our own database.
// First login creates the row, later logins update email/name.
export async function syncUser(req: Request, res: Response) {
  const { userId } = getAuth(req);
  if (!userId) {
    return res.status(401).json({ ok: false, error: "Not signed in" });
  }
  const { email, name } = req.body ?? {};
  if (!email) {
    return res.status(400).json({ ok: false, error: "email required" });
  }
  const user = await prisma.user.upsert({
    where: { clerkId: userId },
    update: { email, name },
    create: { clerkId: userId, email, name },
  });
  res.json({ ok: true, user });
}
