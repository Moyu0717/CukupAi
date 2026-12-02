import { NextResponse, type NextRequest } from "next/server";

// CORS for /api/* so a frontend on another origin (e.g. Vite on localhost:5173 or a
// separate Vercel project) can call this backend. Same-origin requests are unaffected.
// Extra origins: ALLOWED_ORIGINS=https://my-frontend.vercel.app,https://other.app
const DEV_ORIGINS = ["http://localhost:3000", "http://localhost:5173", "http://127.0.0.1:5173"];

function allowedOrigin(origin: string | null): string | null {
  if (!origin) return null;
  // dev origins are for local development only — never in production
  const dev = process.env.NODE_ENV === "production" ? [] : DEV_ORIGINS;
  const extra = (process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return [...dev, ...extra].includes(origin) ? origin : null;
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function middleware(req: NextRequest) {
  const origin = allowedOrigin(req.headers.get("origin"));
  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: origin ? corsHeaders(origin) : {} });
  }
  const res = NextResponse.next();
  if (origin) for (const [k, v] of Object.entries(corsHeaders(origin))) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
