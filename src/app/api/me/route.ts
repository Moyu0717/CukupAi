import { handle, json } from "@/lib/http";
import { check, requireUser } from "@/lib/supabase";

// DELETE /api/me — wipe all of the signed-in user's financial data (profile, records,
// plans, pending money, Milo history). Row level security limits it to their own rows.
// The login itself stays; deleting the account is done in Supabase Auth.
export const DELETE = handle(async (req: Request) => {
  const { supabase, userId } = await requireUser(req);
  for (const table of ["pending_actions", "notification_events", "transactions", "events", "receivables", "calendar_periods", "people", "profiles"]) {
    check(await supabase.from(table).delete().eq("user_id", userId));
  }
  return json({ ok: true });
});
