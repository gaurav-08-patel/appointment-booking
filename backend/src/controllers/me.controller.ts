// Me controllers: current logged-in user from our database.
// GET /api/me
// Frontend calls this after Clerk sign-in + POST /api/auth/sync.
// Returns role/city/imageUrl and providerProfile (null for normal user),
// so frontend can decide /profile vs /provider/profile and hide Book for providers.

import type { Request, Response } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { prisma } from "../lib/prisma.js";

export async function getMe(req: Request, res: Response) {
  const { userId } = getAuth(req);
  if (!userId) {
    return res.status(401).json({ ok: false, error: "Not signed in" });
  }

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { providerProfile: true },
  });

  if (!user) {
    // Signed in with Clerk, but AuthSync has not created DB row yet.
    return res.status(404).json({ ok: false, error: "User not synced yet" });
  }

  // Never send passwordHash to frontend.
  const { passwordHash, ...safeUser } = user;
  res.json({ ok: true, user: safeUser });
}

// PATCH /api/me
// Normal user updates own profile fields collected after signup.
// Only name, city, imageUrl are editable here. Role/email/clerkId never from body.
// Name also updates Clerk first, because AuthSync copies Clerk name back
// into our database on refresh. City/imageUrl live only in our database.
export async function updateMe(req: Request, res: Response) {
  const { userId } = getAuth(req);
  if (!userId) {
    return res.status(401).json({ ok: false, error: "Not signed in" });
  }

  const { name, city, imageUrl } = req.body ?? {};
  const data: { name?: string; city?: string | null; imageUrl?: string | null } = {};

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ ok: false, error: "name must be non-empty" });
    }
    data.name = name.trim().replace(/\s+/g, " ");
  }
  if (city !== undefined) data.city = city ? String(city).trim() : null;
  if (imageUrl !== undefined) data.imageUrl = imageUrl ? String(imageUrl).trim() : null;

  const existing = await prisma.user.findUnique({
    where: { clerkId: userId },
    select: { id: true },
  });
  if (!existing) {
    return res.status(404).json({ ok: false, error: "User not synced yet" });
  }

  if (data.name) {
    // Clerk stores firstName + lastName, our database stores one name.
    const [firstName, ...rest] = data.name.split(" ");
    try {
      await clerkClient.users.updateUser(userId, {
        firstName,
        lastName: rest.join(" "),
      });
    } catch {
      // Do not update only our database, AuthSync would overwrite it.
      return res.status(502).json({ ok: false, error: "Could not update name in Clerk" });
    }
  }

  const user = await prisma.user.update({
    where: { clerkId: userId },
    data,
    include: { providerProfile: true },
  }).catch(() => null);

  if (!user) {
    return res.status(404).json({ ok: false, error: "User not synced yet" });
  }

  const { passwordHash, ...safeUser } = user;
  res.json({ ok: true, user: safeUser });
}
