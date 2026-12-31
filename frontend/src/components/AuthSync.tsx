"use client";

// Runs after Clerk sign-in/sign-up: copies the logged-in user into
// our own database by calling POST /auth/sync on the Express backend.
// Renders nothing on screen.

import { useAuth, useUser } from "@clerk/nextjs";
import { useEffect, useRef } from "react";

export default function AuthSync() {
  const { isLoaded, isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const syncedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user) return;
    if (syncedFor.current === user.id) return;
    syncedFor.current = user.id;

    const email = user.primaryEmailAddress?.emailAddress;
    if (!email) return;

    (async () => {
      try {
        const token = await getToken();
        await fetch("http://localhost:3500/api/auth/sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ email, name: user.fullName ?? undefined }),
        });
      } catch {
        // Backend offline: sync again on next page load / login.
        syncedFor.current = null;
      }
    })();
  }, [isLoaded, isSignedIn, user, getToken]);

  return null;
}
