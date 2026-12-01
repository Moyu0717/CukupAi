import { ApiError, handle, json, readJson } from "@/lib/http";
import { handleChat, type ChatTurn } from "@/lib/milo";
import { requireUser } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// POST /api/chat {message, history?: [{role, content}]}
// -> {reply, actions: [{id, tool_name, args, possible_duplicate}], preview?, simulation}
export const POST = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const body = await readJson(req);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) throw new ApiError(400, "message is required");
  if (message.length > 1000) throw new ApiError(400, "message is too long");
  const history = Array.isArray(body.history)
    ? (body.history as ChatTurn[]).filter((h) => (h?.role === "user" || h?.role === "assistant") && typeof h.content === "string")
    : [];
  return json(await handleChat(supabase, message, history));
});
