// Entry point only: create app, add middleware, mount routes, listen.
// Route logic lives in src/routes/, shared helpers in src/lib/.

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { clerkMiddleware } from "@clerk/express";
import authRouter from "./routes/auth.js";
import healthRouter from "./routes/health.js";

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());
app.use(clerkMiddleware());

app.use("/health", healthRouter);
app.use("/auth", authRouter);

const port = process.env.PORT || 3500;
app.listen(port, () => console.log(`Backend running on ${port}`));
