import express from "express";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();
const app = express();

import { prisma } from "./lib/prisma.js";

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.get("/health/db", async (_req, res) => {
  const userCount = await prisma.user.count();
  res.json({ ok: true, userCount });
});

const port = process.env.PORT || 3500;
app.listen(port, () => console.log(`Backend running on ${port}`));
