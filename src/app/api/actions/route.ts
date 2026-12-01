import { handle, json } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";
import { toRM } from "@/lib/money";

export const dynamic = "force-dynamic";

// GET /api/actions — proposed actions waiting for the user (e.g. from notifications), newest first
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser(req);
  const rows = check(
    await supabase.from("pending_actions").select("id,tool_name,args,created_at").eq("status", "proposed").order("created_at", { ascending: false }).limit(50),
  ) as { id: string; tool_name: string; args: Record<string, unknown>; created_at: string }[];
  return json({
    actions: rows.map((r) => {
      const a = { ...r.args };
      for (const k of Object.keys(a)) if (k.endsWith("_sen") && typeof a[k] === "number") { a[k.replace(/_sen$/, "")] = toRM(a[k] as number); delete a[k]; }
      const source = a._source ?? "chat";
      delete a._source;
      return { id: r.id, tool_name: r.tool_name, args: a, source, created_at: r.created_at };
    }),
  });
});
