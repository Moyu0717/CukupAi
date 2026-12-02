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

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin;
  const supabase = createClient(url, anonKey, { auth: { persistSession: false } });
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/reset-password` });

  return json({ ok: true });
});
