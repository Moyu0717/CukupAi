import { ApiError } from "./http";
import type { Scenario } from "./lifeline";
import { toSen } from "./money";

/** Parse what-if query params: ?extra=100&onTime=1&override_<eventId>=120 (RM). */
export function scenarioFromQuery(params: URLSearchParams): Scenario {
  const scenario: Scenario = { event_budget_overrides: {} };
  const extra = params.get("extra");
  if (extra) scenario.extra_spend_sen = toSen(extra, "extra", { allowZero: true });
  const onTime = params.get("onTime");
  scenario.receivables_on_time = onTime === "1" || onTime === "true";
  for (const [key, value] of params) {
    if (!key.startsWith("override_")) continue;
    const id = key.slice("override_".length);
    if (!id) throw new ApiError(400, "override needs an event id");
    scenario.event_budget_overrides![id] = toSen(value, key, { allowZero: true });
  }
  return scenario;
}
