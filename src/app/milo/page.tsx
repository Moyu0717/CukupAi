"use client";

import { useEffect, useRef, useState } from "react";
import { Card, Pill, PreviewBanner, rm, Loading, BottomNav } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { MicIcon, SendIcon, CheckIcon, CloseIcon, AlertIcon, CalendarIcon, WalletIcon, ArrowDownIcon, ChevronLeft, EditIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
import { useBuddy, PERSONAS, personaLine } from "@/lib/buddy";
import { BuddyAvatar } from "@/components/BuddyAvatar";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  sendChat,
  confirmAction,
  rejectAction,
  supabaseConfigured,
  upload,
  type ChatResponse,
  type ChatAction,
} from "@/lib/client";
import { previewChat } from "@/lib/preview";

type Turn =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; data?: ChatResponse };

const ARG_LABEL: Record<string, string> = {
  type: "Type", amount: "Amount", category: "Category", note: "Note", date: "Date",
  name: "Event", budget: "Budget", paid: "Payment", who: "From", expected_date: "Expected",
  plan: "Plan",
};

const ACTION_TITLES: Record<string, string> = {
  create_event: "New Event",
  record_transaction: "New Transaction",
  create_receivable: "Money Owed to You",
  settle_receivable: "Repayment Received",
  delete_transaction: "Delete Record",
  cancel_event: "Cancel Event",
  add_yearly_item: "New Yearly Item",
  delete_receivable: "Delete Money Owed",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const nowTime = () =>
  new Date().toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" });

const formatDMonYYYY = (d: string) => {
  const date = new Date(`${d}T00:00:00`);
  if (Number.isNaN(date.getTime())) return d;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

function ActionCard({
  action,
  preview,
  onDone,
}: {
  action: ChatAction;
  preview?: { safe_to_spend_before: number; safe_to_spend_after: number };
  onDone: (msg: string) => void;
}) {
  const { malay } = useApp();
  const [status, setStatus] = useState<"pending" | "confirmed" | "rejected">("pending");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isDestructive =
    action.tool_name === "delete_transaction" ||
    action.tool_name === "cancel_event" ||
    action.tool_name === "delete_receivable";

  const icon =
    action.tool_name === "create_event" ||
    action.tool_name === "cancel_event" ||
    action.tool_name === "add_yearly_item" ? (
      <CalendarIcon size={15} />
    ) : action.tool_name === "settle_receivable" ? (
      <ArrowDownIcon size={15} />
    ) : action.tool_name === "delete_transaction" || action.tool_name === "delete_receivable" ? (
      <CloseIcon size={15} />
    ) : (
      <WalletIcon size={15} />
    );

  const rows =
    action.tool_name === "add_yearly_item"
      ? (() => {
          const name = action.args.name != null ? String(action.args.name) : null;
          const mon = MONTHS[Number(action.args.birth_month) - 1] ?? "";
          const yearly =
            action.args.birth_day != null && mon ? `${action.args.birth_day} ${mon}` : null;
          const budget =
            action.args.budget_sen != null
              ? `RM ${(Number(action.args.budget_sen) / 100).toFixed(2)}`
              : null;
          return [
            { label: "Item", value: name },
            { label: "Every year", value: yearly },
            { label: "Budget", value: budget },
          ].filter((r): r is { label: string; value: string } => r.value != null);
        })()
      : Object.entries(action.args)
          .filter(([k, v]) => v !== null && v !== undefined && v !== "" && !k.endsWith("_id") && k !== "relation")
          .map(([k, v]) => ({
            label: k === "label" || k === "description" ? "" : ARG_LABEL[k] ?? k,
            value:
              k === "label" || k === "description"
                ? String(v)
                : k === "amount" || k === "budget" || k === "paid"
                  ? `RM ${Number(v).toFixed(2)}`
                  : k === "type"
                    ? String(v) === "expense"
                      ? malay ? "Perbelanjaan" : "Expense"
                      : String(v) === "income"
                        ? malay ? "Pendapatan" : "Income"
                        : String(v)
                    : (k === "date" || k === "expected_date") && /^\d{4}-\d{2}-\d{2}$/.test(String(v))
                      ? formatDMonYYYY(String(v))
                      : String(v),
          }));

  const act = async (kind: "confirm" | "reject") => {
    setBusy(true);
    setError("");
    try {
      if (action.id.startsWith("preview-")) {
        setStatus(kind === "confirm" ? "confirmed" : "rejected");
        onDone(kind === "confirm" ? "Saved (preview)." : "Rejected (preview).");
        return;
      }
      const s = kind === "confirm" ? await confirmAction(action.id) : await rejectAction(action.id);
      setStatus(kind === "confirm" ? "confirmed" : "rejected");
      onDone(kind === "confirm" ? `Saved. Safe to spend: ${rm(s.lifeline.safe_to_spend)}` : "Rejected.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("pending");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-2.5 overflow-hidden" delay={60}>
      <div className="flex items-center gap-2.5 border-b border-line/70 bg-sage-soft/40 px-4 py-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-card text-forest shadow-card">
          {icon}
        </span>
        <p className="flex-1 text-[13px] font-semibold text-ink">
          {ACTION_TITLES[action.tool_name] ?? "Action"}
        </p>
        {action.possible_duplicate && (
          <Pill tone="warn">
            <AlertIcon size={11} /> Possible duplicate
          </Pill>
        )}
      </div>
      <div className="space-y-1.5 px-4 py-3">
        {rows.map((r, i) => (
          <div key={i} className="flex justify-between text-[13.5px]">
            {r.label ? (
              <>
                <span className="text-ink-soft">{r.label}</span>
                <span className="font-medium text-ink">
                  {r.value === "RM 0.00" && r.label === "Payment" ? <Pill tone="sand">Unpaid</Pill> : r.value}
                </span>
              </>
            ) : (
              <span className="font-medium text-ink">{r.value}</span>
            )}
          </div>
        ))}
        {preview && (
          <div className="mt-2.5 rounded-xl bg-sand/60 px-3.5 py-2.5">
            <p className="text-[12px] font-semibold text-ink">Safe-to-spend preview</p>
            <p className="mt-0.5 text-[16px] font-semibold">
              <span className="text-ink">{rm(preview.safe_to_spend_before)}</span>
              <span className="mx-2 text-ink-soft">→</span>
              <span className={preview.safe_to_spend_after < preview.safe_to_spend_before ? "text-warn" : "text-forest"}>
                {rm(preview.safe_to_spend_after)}
              </span>
            </p>
          </div>
        )}
        {error && <p className="text-[12.5px] text-risk">{error}</p>}
        {status === "pending" ? (
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => void act("reject")}
              disabled={busy}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-forest/40 py-2.5 text-[13.5px] font-semibold text-forest transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <CloseIcon size={15} /> Reject
            </button>
            <button
              onClick={() => void act("confirm")}
              disabled={busy}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-[13.5px] font-semibold text-cream transition-all active:scale-[0.98] disabled:opacity-50 ${
                isDestructive ? "bg-risk" : "bg-forest"
              }`}
            >
              <CheckIcon size={15} /> {isDestructive ? "Yes, delete" : "Confirm"}
            </button>
          </div>
        ) : (
          <p className={`mt-3 text-center text-[12.5px] font-medium ${status === "confirmed" ? "text-forest" : "text-ink-soft"}`}>
            {status === "confirmed" ? "Saved — nothing was written until you confirmed." : "Rejected — nothing was saved."}
          </p>
        )}
      </div>
    </Card>
  );
}

function Waveform({ active }: { active: boolean }) {
  return (
    <div className="flex h-8 items-center justify-center gap-[3px]">
      {Array.from({ length: 22 }).map((_, i) => (
        <span
          key={i}
          className={`w-[3px] origin-center rounded-full bg-sage ${active ? "animate-flow" : ""}`}
          style={{
            height: active ? `${8 + ((i * 7) % 16)}px` : "4px",
            animationDelay: `${i * 0.03}s`,
            animationDuration: `${1 + (i % 4) * 0.25}s`,
            opacity: active ? 0.9 : 0.35,
            transition: "height 0.3s ease",
          }}
        />
      ))}
    </div>
  );
}

export default function MiloPage() {
  const { state, previewMode, setState, refresh, malay, loading: appLoading } = useApp();
  const router = useRouter();

  // signed-out visitors (not preview mode) get the sign-in flow, like records/planner
  useEffect(() => {
    if (!previewMode && !appLoading && !state) router.replace("/welcome");
  }, [previewMode, appLoading, state, router]);
  const [settings, saveSettings] = useBuddy();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordNote, setRecordNote] = useState("");
  const [recordSeconds, setRecordSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<{ role: "user" | "assistant"; content: string }[]>([]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, thinking]);

  // recording duration ticker
  useEffect(() => {
    if (!recording) return;
    setRecordSeconds(0);
    const id = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  const say = (message: string) => {
    if (!message.trim() || thinking) return;
    const mine: Turn = { role: "user", content: message.trim() };
    setTurns((t) => [...t, mine]);
    setInput("");
    setThinking(true);
    (async () => {
      try {
        const persona =
          settings.persona === "cheeky"
            ? "sassy"
            : settings.persona === "gentle"
              ? "gentle"
              : "coach";
        const res = previewMode
          ? previewChat(message.trim())
          : await sendChat(message.trim(), historyRef.current.slice(-10), persona);
        setTurns((t) => [...t, { role: "assistant", content: res.reply, data: res }]);
        historyRef.current.push({ role: "user", content: message.trim() });
        historyRef.current.push({ role: "assistant", content: res.reply });
      } catch (err) {
        const e = err as Error & { code?: string; status?: number };
        // 429 rate limit: keep the user's message so they can retry without retyping
        if (e.status === 429 || e.code === "rate_limited") {
          setInput(message.trim());
          setTurns((t) => [...t, { role: "assistant", content: `${e.message}. Your message is kept in the input — try again in a moment.` }]);
        } else {
          setTurns((t) => [
            ...t,
            { role: "assistant", content: e.message || `${settings.name} is unavailable right now. Please use manual entry.` },
          ]);
        }
      } finally {
        setThinking(false);
      }
    })();
  };

  // ── voice recording ───────────────────────────────────────────
  const startRecording = async () => {
    setRecordNote("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => chunksRef.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 2000) {
          setRecordNote("Recording was too short.");
          return;
        }
        setThinking(true);
        try {
          if (supabaseConfigured) {
            const fd = new FormData();
            fd.append("audio", blob, "speech.webm");
            const res = await upload("/api/transcribe", fd);
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw Object.assign(new Error(body.error || "Transcription failed."), { status: res.status, code: body.code });
            // Review before sending: transcript goes into the input, not straight to chat
            setInput(String(body.text || ""));
            setRecordNote("Transcription ready — review it, then press send.");
          } else {
            setInput("I spent RM8 on lunch");
            setRecordNote("Preview mode: sample transcription — review, then send.");
          }
        } catch (err) {
          const e = err as Error & { status?: number };
          setRecordNote(e.status === 429 ? `${e.message}. Try again in a moment.` : e.message || "Could not transcribe.");
        } finally {
          setThinking(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setRecordNote("Microphone unavailable — you can type instead.");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  if (!state) return <Loading label={`Waking ${settings.name}…`} />;

  const afterAction = async (msg: string) => {
    if (previewMode) return;
    const s = await refresh();
    void s;
    void msg;
  };

  const budgetLeft = state.today_budget?.left ?? 0;

  return (
    <div className="paper-texture min-h-dvh pb-[152px]">
      <div className="mx-auto max-w-md px-5">
        <div className="mt-2 flex items-center gap-3">
          <Link
            href="/home"
            aria-label="Back"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card text-forest shadow-card transition-all active:scale-95"
          >
            <ChevronLeft size={20} />
          </Link>
          <BuddyAvatar look={settings.look} size={46} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[16px] font-extrabold text-ink">{settings.name}</h1>
            <p className="text-[11.5px] text-ink-soft">
              {PERSONAS.find((p) => p.id === settings.persona)?.label} · EN / BM / 中文
            </p>
            <div className="mt-1.5 flex gap-1.5">
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => saveSettings({ ...settings, persona: p.id })}
                  aria-pressed={settings.persona === p.id}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    settings.persona === p.id ? "bg-forest text-cream" : "bg-sand text-ink-soft hover:text-ink"
                  }`}
                >
                  {malay ? (p.id === "gentle" ? "Lembut" : p.id === "cheeky" ? "Nakal" : "Jurulatih") : p.label}
                </button>
              ))}
            </div>
          </div>
          <Link
            href="/buddy"
            aria-label="Customise buddy"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card text-forest shadow-card transition-all active:scale-95"
          >
            <EditIcon size={18} />
          </Link>
        </div>
        {previewMode && <div className="mt-3"><PreviewBanner /></div>}

        {/* conversation */}
        <div className="mt-5 space-y-3 pb-4">
          {turns.length === 0 && !thinking && (
            <div className="animate-rise">
              <div className="flex justify-start gap-2">
                <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage-soft text-forest" aria-hidden>
                  <BuddyAvatar look={settings.look} size={28} />
                </span>
                <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-[14px] leading-relaxed text-ink shadow-card">
                  {personaLine(settings.persona, budgetLeft)}
                </div>
              </div>
            </div>
          )}
          {turns.map((t, i) =>
            t.role === "user" ? (
              <div key={i} className="animate-rise">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-[14px] leading-relaxed text-cream shadow-card">
                    {t.content}
                  </div>
                </div>
                <p className="mt-1 pr-1 text-right text-[10.5px] text-ink-soft/70">{nowTime()}</p>
              </div>
            ) : (
              <div key={i} className="animate-rise">
                <div className="flex justify-start gap-2">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage-soft text-forest" aria-hidden>
                    <BuddyAvatar look={settings.look} size={28} />
                  </span>
                  <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-[14px] leading-relaxed text-ink shadow-card">
                    {t.content}
                  </div>
                </div>
                {t.data?.preview && t.data.actions.length > 0 && (
                  <p className="mt-2 px-1 text-[11.5px] font-medium text-ink-soft">
                    Confirm below — safe-to-spend preview is shown before anything is saved.
                  </p>
                )}
                {t.data?.actions.map((a) => (
                  <ActionCard key={a.id} action={a} preview={t.data?.preview} onDone={() => void afterAction("")} />
                ))}
                {t.data?.simulation && <SimulationCard sim={t.data.simulation} />}
              </div>
            ),
          )}
          {thinking && (
            <div className="flex items-center gap-2 px-9">
              <Waveform active />
              <span className="text-[12.5px] text-ink-soft">
                {recording ? `Recording… ${Math.floor(recordSeconds / 60)}:${String(recordSeconds % 60).padStart(2, "0")}` : "Thinking…"}
              </span>
            </div>
          )}
          {recordNote && <p className="px-1 text-[12px] text-warn">{recordNote}</p>}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* composer, stacked directly above the bottom navigation */}
      <div className="pb-safe fixed inset-x-0 bottom-[84px] z-40 border-t border-line/80 bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-3">
          <button
            onClick={recording ? stopRecording : () => void startRecording()}
            aria-label={recording ? "Stop recording" : "Record voice"}
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-card transition-all active:scale-95 ${
              recording ? "bg-risk" : "bg-forest"
            }`}
          >
            {recording && <span className="absolute inset-0 animate-breathe rounded-full bg-risk/30" aria-hidden="true" />}
            <MicIcon size={20} className="relative text-cream" />
          </button>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && say(input)}
            placeholder={recording ? "Listening…" : `Type or speak to ${settings.name}`}
            className="min-w-0 flex-1 rounded-full border border-line bg-cream/70 px-4 py-2.5 text-[14px] text-ink placeholder:text-ink-soft/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
          />
          <button
            onClick={() => say(input)}
            disabled={!input.trim() || thinking}
            aria-label="Send"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage-soft text-forest shadow-card transition-all active:scale-95 disabled:opacity-40"
          >
            <SendIcon size={18} />
          </button>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

function SimulationCard({ sim }: { sim: NonNullable<ChatResponse["simulation"]> }) {
  const down = sim.delta_end_balance < 0;
  return (
    <Card className="mt-2.5 p-4">
      <p className="text-[12.5px] font-semibold text-ink">Simulation — nothing was changed</p>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl bg-cream px-3 py-2.5">
          <p className="text-[11px] text-ink-soft">Now</p>
          <p className="text-[15px] font-semibold text-ink">{rm(sim.baseline.safe_to_spend)}</p>
        </div>
        <div className={`rounded-xl px-3 py-2.5 ${down ? "bg-[#f3e0dd]" : "bg-sage-soft"}`}>
          <p className="text-[11px] text-ink-soft">After</p>
          <p className={`text-[15px] font-semibold ${down ? "text-risk" : "text-forest"}`}>{rm(sim.simulated.safe_to_spend)}</p>
        </div>
      </div>
      {sim.simulated.shortfall_date && (
        <p className="mt-2 text-[12.5px] font-medium text-risk">
          Shortfall could begin {new Date(`${sim.simulated.shortfall_date}T00:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}.
        </p>
      )}
    </Card>
  );
}
