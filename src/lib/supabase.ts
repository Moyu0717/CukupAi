import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./http";

/** Project URL without a trailing /rest/v1 or slash (a common copy-paste mistake). */
export function supabaseUrl(): string | undefined {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
}

export interface AuthedContext {
  supabase: SupabaseClient;
  userId: string;
}

/**
 * Builds a Supabase client that acts as the signed-in user, so row level
 * security applies to every query. Expects `Authorization: Bearer <access token>`.
 */
export async function requireUser(req: Request): Promise<AuthedContext> {
  const url = supabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new ApiError(500, "Supabase is not configured");

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new ApiError(401, "Not signed in");

  const supabase = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "Not signed in");
  return { supabase, userId: data.user.id };
}

/** Throw a 500 for unexpected database errors. */
export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new ApiError(500, `Database error: ${result.error.message}`);
  return result.data;
}
