// Auth routes. Mounted in server.ts as app.use("/auth", authRouter),
// so POST /sync here becomes POST /auth/sync.

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { prisma } from "../lib/prisma.js";

const authRouter = Router();

// Copy the logged-in Clerk user into our own database.
// First login creates the row, later logins update email/name.
authRouter.post("/sync", async (req, res) => {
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
});

export default authRouter;
