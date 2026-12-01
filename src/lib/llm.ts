// Minimal OpenAI-compatible chat client for ILMU and Gemini, with automatic fallback.

export type Provider = "ilmu" | "gemini";
export type Purpose = "chat" | "explain" | "vision";

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null | ContentPart[];
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export type ContentPart = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ToolDef {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

export interface ChatResult {
  provider: Provider;
  content: string | null;
  tool_calls: { id: string; name: string; args: Record<string, unknown> }[];
}

interface ProviderConfig {
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  explainModel: string;
  visionModel: string;
}

function config(p: Provider): ProviderConfig | null {
  if (p === "ilmu") {
    const baseUrl = process.env.ILMU_BASE_URL || "https://api.ilmu.ai/v1";
    const apiKey = process.env.ILMU_API_KEY;
    if (!apiKey) return null;
    return {
      baseUrl,
      apiKey,
      chatModel: process.env.ILMU_CHAT_MODEL || "ilmu-glm-5.3-flash",
      explainModel: process.env.ILMU_EXPLAIN_MODEL || "ilmu-glm-5.3-flash",
      visionModel: process.env.ILMU_VISION_MODEL || "ilmu-vision-v1.3",
    };
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash";
  return {
    baseUrl: process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai",
    apiKey,
    chatModel: model,
    explainModel: model,
    visionModel: model,
  };
}

export function providerOrder(): Provider[] {
  const first: Provider = process.env.LLM_PROVIDER === "gemini" ? "gemini" : "ilmu";
  const second: Provider = first === "ilmu" ? "gemini" : "ilmu";
  return [first, second].filter((p) => config(p) !== null);
}

function parseArgs(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

async function callOnce(
  p: Provider,
  body: { messages: ChatMessage[]; tools?: ToolDef[]; purpose: Purpose; temperature?: number; maxTokens?: number },
  timeoutMs: number,
): Promise<ChatResult> {
  const c = config(p)!;
  const res = await fetch(`${c.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${c.apiKey}` },
    body: JSON.stringify({
      model: body.purpose === "explain" ? c.explainModel : body.purpose === "vision" ? c.visionModel : c.chatModel,
      messages: body.messages,
      ...(body.tools?.length ? { tools: body.tools, tool_choice: "auto" } : {}),
      temperature: body.temperature ?? 0.2,
      // Milo replies are 1-2 sentences; cap output to keep pay-as-you-go cost low
      max_tokens: body.maxTokens ?? (body.purpose === "explain" ? 200 : 400),
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${p} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const msg = data?.choices?.[0]?.message ?? {};
  return {
    provider: p,
    content: typeof msg.content === "string" ? msg.content : null,
    tool_calls: (msg.tool_calls ?? []).map((tc: ToolCall) => ({
      id: tc.id,
      name: tc.function?.name,
      args: parseArgs(tc.function?.arguments),
    })),
  };
}

/** Try the main provider, fall back to the other one once. */
export async function chat(opts: {
  messages: ChatMessage[];
  tools?: ToolDef[];
  purpose?: Purpose;
  maxTokens?: number;
  provider?: Provider;
  timeoutMs?: number;
}): Promise<ChatResult> {
  const order = opts.provider ? [opts.provider] : providerOrder();
  if (order.length === 0) throw new Error("No LLM provider configured (set ILMU_* or GEMINI_* in .env.local)");
  let lastErr: unknown;
  for (const p of order) {
    try {
      return await callOnce(p, { messages: opts.messages, tools: opts.tools, purpose: opts.purpose ?? "chat", maxTokens: opts.maxTokens }, opts.timeoutMs ?? 20_000);
    } catch (err) {
      console.warn(`[llm] ${p} failed:`, err);
      lastErr = err;
    }
  }
  throw lastErr;
}
