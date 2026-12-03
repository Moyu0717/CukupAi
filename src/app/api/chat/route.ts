import { ApiError, handle, json, readJson } from "@/lib/http";
import { handleChat, PERSONAS, type ChatTurn, type Persona } from "@/lib/milo";
import { allow } from "@/lib/ratelimit";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/chat {message, history?: [{role, content}], persona?: "gentle" | "sassy" | "coach"}
// -> {reply, actions: [{id, tool_name, args, possible_duplicate}], preview?, simulation}
export const POST = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  if (!allow(`chat:${userId}`, 20, 60_000)) throw new ApiError(429, "Too many messages, wait a moment", { code: "rate_limited" });
  const body = await readJson(req);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) throw new ApiError(400, "message is required");
  if (message.length > 1000) throw new ApiError(400, "message is too long");
  const persona = PERSONAS.includes(body.persona as Persona) ? (body.persona as Persona) : undefined;
  const history = Array.isArray(body.history)
    ? (body.history as ChatTurn[]).filter((h) => (h?.role === "user" || h?.role === "assistant") && typeof h.content === "string")
    : [];
  return json(await handleChat(supabase, message, history, persona));
});
