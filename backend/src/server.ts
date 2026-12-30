import express from "express";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();
const app = express();

import { clerkMiddleware, getAuth } from "@clerk/express";
import { prisma } from "./lib/prisma.js";

app.use(cors());
app.use(express.json());
app.use(clerkMiddleware());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/health/db", async (_req, res) => {
  const userCount = await prisma.user.count();
  res.json({ ok: true, userCount });
});

app.post("/auth/sync", async (req, res) => {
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

const port = process.env.PORT || 3500;
app.listen(port, () => console.log(`Backend running on ${port}`));
