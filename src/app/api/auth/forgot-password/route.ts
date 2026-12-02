import { createClient } from "@supabase/supabase-js";
import { ApiError, handle, json, readJson } from "@/lib/http";
import { supabaseUrl } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// POST /api/auth/forgot-password { email }
// Sends a Supabase password-recovery email pointing at /reset-password.
// No auth. Always 200 { ok: true }: Supabase reveals whether an account exists,
// so failures are swallowed to avoid leaking which emails are registered.
export const POST = handle(async (req: Request) => {
  const body = await readJson(req);
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError(400, "Please enter a valid email address");

  const url = supabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new ApiError(500, "Supabase is not configured");

  // Don't trust the request Host in production: the recovery link carries the
  // access token, so the redirect must be a known-good origin.
  const origin =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : new URL(req.url).origin);

  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` });
  // log for ops, but the response stays { ok: true } — an error message would
  // reveal whether the email is registered (or that it isn't)
  if (error) console.error("resetPasswordForEmail failed:", error.message);

  return json({ ok: true });
});
