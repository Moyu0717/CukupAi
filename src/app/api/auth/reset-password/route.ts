import { ApiError, handle, json, readJson } from "@/lib/http";
import { supabaseUrl } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// POST /api/auth/reset-password { password }
// Sets a new password for the Bearer token's user — the recovery session's
// access_token from the email link. Calls GoTrue directly because the API-route
// client is per-request and we want no session persistence here.
export const POST = handle(async (req: Request) => {
  const url = supabaseUrl();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new ApiError(500, "Supabase is not configured");

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new ApiError(401, "Not signed in");

  const body = await readJson(req);
  const password = typeof body.password === "string" ? body.password : "";
  if (password.length < 6) throw new ApiError(400, "Password must be at least 6 characters");

  const res = await fetch(`${url}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { msg?: string; message?: string } | null;
    const message = detail?.msg ?? detail?.message ?? "Could not update the password";
    // expired/invalid recovery token vs a rejected password
    const status = res.status === 401 ? 401 : 400;
    throw new ApiError(status, message);
  }

  return json({ ok: true });
});
