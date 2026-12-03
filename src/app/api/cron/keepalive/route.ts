import { createClient } from "@supabase/supabase-js";
import { ApiError, handle, json } from "@/lib/http";
import { supabaseUrl } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/cron/keepalive — called once a day by Vercel Cron (vercel.json) so the
// free Supabase project never counts as inactive and gets paused.
export const GET = handle(async (req: Request) => {
  const secret = process.env.CRON_SECRET;
  // in production an unset secret must not leave the route open to anyone
  if (!secret && process.env.VERCEL_ENV === "production") throw new ApiError(401, "CRON_SECRET is not configured");
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) throw new ApiError(401, "Unauthorized");
  const url = supabaseUrl(), anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new ApiError(500, "Supabase is not configured");
  const supabase = createClient(url, anon, { auth: { persistSession: false } });
  const { error } = await supabase.rpc("ping");
  if (error) throw new ApiError(502, `Supabase ping failed: ${error.message}`);
  return json({ ok: true, at: new Date().toISOString() });
});
