"use client";

import { useEffect, useRef, useState } from "react";
import { AppHeader, BottomNav, Card, Pill, PreviewBanner, rm, Loading, Hero } from "@/components/ui";
import { EmptyLeaves } from "@/components/illustrations";
import { MicIcon, SendIcon, CheckIcon, CloseIcon, AlertIcon, CalendarIcon, WalletIcon, ArrowDownIcon, SproutIcon } from "@/components/icons";
import { useApp } from "@/lib/app-shell";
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
};

const nowTime = () =>
  new Date().toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" });

function ActionCard({
  action,
  preview,
  onDone,
}: {
  action: ChatAction;
  preview?: { safe_to_spend_before: number; safe_to_spend_after: number };
  onDone: (msg: string) => void;
}) {
  const [status, setStatus] = useState<"pending" | "confirmed" | "rejected">("pending");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isEvent = action.tool_name === "create_event";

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
          {isEvent ? <CalendarIcon size={15} /> : action.tool_name === "settle_receivable" ? <ArrowDownIcon size={15} /> : <WalletIcon size={15} />}
        </span>
        <p className="flex-1 text-[13px] font-semibold text-ink">
          {action.tool_name === "create_event"
            ? "New Event"
            : action.tool_name === "record_transaction"
              ? "New Transaction"
              : action.tool_name === "create_receivable"
                ? "Money Owed to You"
                : "Repayment Received"}
        </p>
        {action.possible_duplicate && (
          <Pill tone="warn">
            <AlertIcon size={11} /> Possible duplicate
          </Pill>
        )}
      </div>
      <div className="space-y-1.5 px-4 py-3">
        {Object.entries(action.args)
          .filter(([, v]) => v !== null && v !== undefined && v !== "")
          .map(([k, v]) => (
            <div key={k} className="flex justify-between text-[13.5px]">
              <span className="text-ink-soft">{ARG_LABEL[k] ?? k}</span>
              <span className="font-medium text-ink">
                {k === "paid" && String(v) === "0" ? <Pill tone="sand">Unpaid</Pill> : String(v)}
              </span>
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
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-forest py-2.5 text-[13.5px] font-semibold text-cream transition-all active:scale-[0.98] disabled:opacity-50"
            >
              <CheckIcon size={15} /> Confirm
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
          // animate-flow makes Tailwind v4 emit the @keyframes flow from @theme;
          // the inline delay/duration customises each bar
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
  const { state, previewMode, setState, refresh, malay } = useApp();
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
        const res = previewMode
          ? previewChat(message.trim())
          : await sendChat(message.trim(), historyRef.current.slice(-10));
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
            { role: "assistant", content: e.message || "Milo is unavailable right now. Please use manual entry." },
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

  if (!state) return <Loading label="Waking Milo…" />;

  const afterAction = async (msg: string) => {
    if (previewMode) return;
    const s = await refresh();
    void s;
    void msg;
  };

  return (
    <div className="paper-texture min-h-dvh pb-28">
      <AppHeader />
      <div className="mx-auto max-w-md px-5">
        <div className="mt-2 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-forest">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <path d="M12 20v-7M12 13c-1-4-4-6-8-6 1 4 4 6 8 6ZM12 13c1-4 4-6 8-6-1 4-4 6-8 6Z" />
            </svg>
          </span>
          <div>
            <h1 className="font-journal text-[22px] font-semibold text-ink">Milo</h1>
            <p className="text-[12px] text-ink-soft">{malay ? "Pembantu kewangan anda" : "Your financial assistant"}</p>
          </div>
        </div>
        <Hero
          src="/assets/cukup/milo-microphone.webp"
          alt="Premium desk microphone with plants and coins"
          height={165}
          tint="#E2D0B7"
          position="center 55%"
        />
        {previewMode && <div className="-mt-4 relative z-10"><PreviewBanner /></div>}

        {/* conversation */}
        <div className="mt-5 space-y-3">
          {turns.length === 0 && !thinking && (
            <Card className="px-4 py-8 text-center">
              <EmptyLeaves className="mx-auto w-40" />
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                “我刚刚吃饭花了 RM8”<br />
                “下星期去 KL 比赛，大概 RM150”<br />
                “如果我现在买 RM100 的鞋呢？”
              </p>
            </Card>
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
              <div className="animate-rise">
                <div className="flex justify-start gap-2">
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sage-soft text-forest" aria-hidden>
                    <SproutIcon size={15} />
                  </span>
                  <div className="max-w-[82%] rounded-2xl rounded-bl-md bg-card px-4 py-2.5 text-[14px] leading-relaxed text-ink shadow-card">
                    {t.content}
                  </div>
                </div>
                {t.data?.preview && t.data.actions.length > 0 && (
                  <p className="mt-2 px-1 text-[11.5px] font-medium text-ink-soft">
                    Confirm below — safe-to-spent preview is shown before anything is saved.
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

      {/* composer */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-card/95 backdrop-blur-sm">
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
            placeholder={recording ? "Listening…" : "Type or speak to Milo"}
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
