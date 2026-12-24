"use client";

import { z } from "zod";
import { primeSessionUser } from "@/lib/auth/profile-store";
import { getSnapshot } from "@/lib/auth/token-store";
import { apiFetch } from "./client";
import { userSchema, type User } from "./schemas";

const connectionsSchema = z.object({ password: z.boolean(), google: z.boolean() });
const allowanceSchema = z.object({
  daily_limit: z.number().int().positive(),
  left: z.number().int().nonnegative(),
  resets_at: z.string(),
});

export type Connections = z.infer<typeof connectionsSchema>;
export type Allowance = z.infer<typeof allowanceSchema>;

export async function fetchConnections(): Promise<Connections> {
  return connectionsSchema.parse(await apiFetch<unknown>("/api/v1/auth/connections"));
}

export async function fetchAllowance(): Promise<Allowance> {
  return allowanceSchema.parse(
    await apiFetch<unknown>("/api/v1/generation-requests/allowance"),
  );
}

export async function updateName(name: string): Promise<User> {
  const token = getSnapshot();
  const user = userSchema.parse(
    await apiFetch<unknown>("/api/v1/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  );
  // Other pages greet the writer by name without asking the server again.
  if (token) primeSessionUser(user, token);
  return user;
}
