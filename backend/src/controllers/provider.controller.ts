// Provider controllers: Become a Provider setup.
// POST /api/provider/setup
// One request from the 3-step form creates ProviderProfile + first Service
// + AvailabilityRules and switches role CUSTOMER -> PROVIDER.
// All of it runs in one transaction: all succeed, or nothing is created.

import type { Request, Response } from "express";
import { getAuth } from "@clerk/express";
import { prisma } from "../lib/prisma.js";
import { ProviderCategory } from "../generated/prisma/client.js";

// Optional text: missing, null, or blank becomes null in database.
function optionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

// Optional list of text, example languages: ["English", "Tamil"].
// Returns null when value is present but is not a list of strings.
function optionalTextList(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  if (!value.every((item) => typeof item === "string")) return null;
  return value.map((item) => item.trim()).filter(Boolean);
}

// Timezone must be a real IANA name, example "Asia/Kolkata".
// Random string would break slot calculation later, so reject it here.
// Returns true only when timezone is a real IANA name.
function isValidTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export async function setupProvider(req: Request, res: Response) {
  const { userId } = getAuth(req);
  if (!userId) {
    return res.status(401).json({ ok: false, error: "Not signed in" });
  }

  const { profile, service, availability } = req.body ?? {};
  if (!profile || !service || !availability) {
    return res.status(400).json({
      ok: false,
      error: "profile, service and availability are required",
    });
  }

  // Step 1: profile. Category, headline, city are required.
  const category = profile.category;
  if (!Object.values(ProviderCategory).includes(category)) {
    return res.status(400).json({ ok: false, error: "profile.category is invalid" });
  }
  const headline = optionalText(profile.headline);
  const city = optionalText(profile.city);
  if (!headline) {
    return res.status(400).json({ ok: false, error: "profile.headline is required" });
  }
  if (!city) {
    return res.status(400).json({ ok: false, error: "profile.city is required" });
  }

  // Timezone optional, default Asia/Kolkata, but if sent it must be real.
  let timezone = "Asia/Kolkata";
  const sentTimezone = optionalText(profile.timezone);
  if (sentTimezone) {
    if (!isValidTimezone(sentTimezone)) {
      return res.status(400).json({
        ok: false,
        error: "profile.timezone must be a real timezone, example Asia/Kolkata",
      });
    }
    timezone = sentTimezone;
  }

  const languages = optionalTextList(profile.languages);
  const credentials = optionalTextList(profile.credentials);
  if (!languages) {
    return res.status(400).json({ ok: false, error: "profile.languages must be a list of strings" });
  }
  if (!credentials) {
    return res.status(400).json({ ok: false, error: "profile.credentials must be a list of strings" });
  }

  let experienceYears: number | null = null;
  if (profile.experienceYears !== undefined && profile.experienceYears !== null) {
    if (!Number.isInteger(profile.experienceYears) || profile.experienceYears < 0) {
      return res.status(400).json({
        ok: false,
        error: "profile.experienceYears must be a whole number, 0 or more",
      });
    }
    experienceYears = profile.experienceYears;
  }

  // Step 2: first service. Category is not sent again, service inherits
  // provider category. Price comes as rupees, database stores paise.
  const serviceName = optionalText(service.name);
  if (!serviceName) {
    return res.status(400).json({ ok: false, error: "service.name is required" });
  }
  if (!Number.isInteger(service.durationMin) || service.durationMin <= 0) {
    return res.status(400).json({
      ok: false,
      error: "service.durationMin must be a whole number above 0",
    });
  }
  if (typeof service.priceRupees !== "number" || !Number.isFinite(service.priceRupees) || service.priceRupees < 0) {
    return res.status(400).json({
      ok: false,
      error: "service.priceRupees must be a number, 0 or more",
    });
  }
  const pricePaise = Math.round(service.priceRupees * 100);

  // Step 3: availability. weekday 0 Sunday to 6 Saturday.
  // startMin/endMin are minutes from midnight: 480 = 8 AM, 1200 = 8 PM.
  if (!Array.isArray(availability) || availability.length === 0) {
    return res.status(400).json({
      ok: false,
      error: "availability needs at least 1 day",
    });
  }
  const seenWeekdays = new Set<number>();
  for (const rule of availability) {
    const { weekday, startMin, endMin } = rule ?? {};
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      return res.status(400).json({ ok: false, error: "availability weekday must be 0 to 6" });
    }
    if (seenWeekdays.has(weekday)) {
      return res.status(400).json({ ok: false, error: "availability weekday is repeated" });
    }
    seenWeekdays.add(weekday);
    if (!Number.isInteger(startMin) || startMin < 0 || startMin > 1439) {
      return res.status(400).json({ ok: false, error: "availability startMin must be 0 to 1439" });
    }
    if (!Number.isInteger(endMin) || endMin < 1 || endMin > 1440) {
      return res.status(400).json({ ok: false, error: "availability endMin must be 1 to 1440" });
    }
    if (endMin <= startMin) {
      return res.status(400).json({
        ok: false,
        error: "availability endMin must be after startMin",
      });
    }
  }

  const existingUser = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { providerProfile: true },
  });
  if (!existingUser) {
    return res.status(404).json({ ok: false, error: "User not synced yet" });
  }
  if (existingUser.role === "PROVIDER" || existingUser.providerProfile) {
    return res.status(409).json({ ok: false, error: "Already a provider" });
  }

  // Transaction: profile, service, availability, role change together.
  // isVerified/isActive are never taken from body. Learning version goes
  // live unverified, admin verification comes later.
  const user = await prisma.$transaction(async (tx) => {
    await tx.providerProfile.create({
      data: {
        userId: existingUser.id,
        category,
        headline,
        city,
        bio: optionalText(profile.bio),
        imageUrl: optionalText(profile.imageUrl),
        addressLine: optionalText(profile.addressLine),
        state: optionalText(profile.state),
        pincode: optionalText(profile.pincode),
        languages,
        credentials,
        experienceYears,
        timezone,
        isVerified: false,
        isActive: true,
        services: {
          create: {
            name: serviceName,
            description: optionalText(service.description),
            durationMin: service.durationMin,
            pricePaise,
            imageUrl: optionalText(service.imageUrl),
          },
        },
        availabilityRules: {
          create: availability.map((rule) => ({
            weekday: rule.weekday,
            startMin: rule.startMin,
            endMin: rule.endMin,
          })),
        },
      },
    });

    return tx.user.update({
      where: { id: existingUser.id },
      data: { role: "PROVIDER" },
      include: {
        providerProfile: {
          include: {
            services: true,
            availabilityRules: { orderBy: { weekday: "asc" } },
          },
        },
      },
    });
  });

  const { passwordHash, ...safeUser } = user;
  res.status(201).json({ ok: true, user: safeUser });
}

// Find signed-in user's own provider profile.
// Returns profile, or sends 401/404/403 and returns null.
async function findOwnProvider(req: Request, res: Response) {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ ok: false, error: "Not signed in" });
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: { providerProfile: true },
  });
  if (!user) {
    res.status(404).json({ ok: false, error: "User not synced yet" });
    return null;
  }
  if (!user.providerProfile) {
    res.status(403).json({ ok: false, error: "Not a provider" });
    return null;
  }
  return user.providerProfile;
}

// GET /api/provider/profile
// One call for dashboard/profile page: profile + services + availability.
// GET /api/me only returns profile row, this returns everything nested.
export async function getProviderProfile(req: Request, res: Response) {
  const profile = await findOwnProvider(req, res);
  if (!profile) return;

  const fullProfile = await prisma.providerProfile.findUnique({
    where: { id: profile.id },
    include: {
      services: { orderBy: { createdAt: "asc" } },
      availabilityRules: { orderBy: { weekday: "asc" } },
    },
  });
  res.json({ ok: true, profile: fullProfile });
}

// PATCH /api/provider/profile
// Partial update: only sent fields change.
// Category locked after setup, isVerified admin-only later, both ignored.
// isActive allowed: provider can hide own listing, vacation mode.
export async function updateProviderProfile(req: Request, res: Response) {
  const profile = await findOwnProvider(req, res);
  if (!profile) return;

  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  // Required fields cannot be blanked.
  for (const field of ["headline", "city"] as const) {
    if (field in body) {
      const value = optionalText(body[field]);
      if (!value) {
        return res.status(400).json({ ok: false, error: `${field} cannot be blank` });
      }
      data[field] = value;
    }
  }

  // Optional text fields can be cleared with null or blank.
  for (const field of ["bio", "imageUrl", "addressLine", "state", "pincode"] as const) {
    if (field in body) data[field] = optionalText(body[field]);
  }

  for (const field of ["languages", "credentials"] as const) {
    if (field in body) {
      const value = optionalTextList(body[field]);
      if (!value) {
        return res.status(400).json({
          ok: false,
          error: `${field} must be a list of strings`,
        });
      }
      data[field] = value;
    }
  }

  if ("experienceYears" in body) {
    if (body.experienceYears === null) {
      data.experienceYears = null;
    } else if (Number.isInteger(body.experienceYears) && body.experienceYears >= 0) {
      data.experienceYears = body.experienceYears;
    } else {
      return res.status(400).json({
        ok: false,
        error: "experienceYears must be a whole number, 0 or more",
      });
    }
  }

  if ("timezone" in body) {
    const sentTimezone = optionalText(body.timezone);
    if (!sentTimezone || !isValidTimezone(sentTimezone)) {
      return res.status(400).json({
        ok: false,
        error: "timezone must be a real timezone, example Asia/Kolkata",
      });
    }
    data.timezone = sentTimezone;
  }

  if ("isActive" in body) {
    if (typeof body.isActive !== "boolean") {
      return res.status(400).json({ ok: false, error: "isActive must be true or false" });
    }
    data.isActive = body.isActive;
  }

  const updated = await prisma.providerProfile.update({
    where: { id: profile.id },
    data,
    include: {
      services: { orderBy: { createdAt: "asc" } },
      availabilityRules: { orderBy: { weekday: "asc" } },
    },
  });
  res.json({ ok: true, profile: updated });
}
