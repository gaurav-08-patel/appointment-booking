// Entry point only: create app, add middleware, mount routes, listen.
// Routes in src/routes/, logic in src/controllers/, helpers in src/lib/.

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { clerkMiddleware } from "@clerk/express";
import authRouter from "./routes/auth.routes.js";
import healthRouter from "./routes/health.routes.js";
import meRouter from "./routes/me.routes.js";
import providerRouter from "./routes/provider.routes.js";

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());
app.use(clerkMiddleware());

app.use("/api/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/me", meRouter);
app.use("/api/provider", providerRouter);

const port = process.env.PORT || 3500;
app.listen(port, () => console.log(`Backend running on ${port}`));
