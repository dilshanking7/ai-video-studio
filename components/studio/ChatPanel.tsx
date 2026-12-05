"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles } from "lucide-react";
import type { ChatMessage } from "@/lib/types";

const CHIPS = [
  { label: "Add Emoji", prompt: "Har scene ke liye ek accha emoji add karo jo mood bataye." },
  { label: "Change Vibe", prompt: "Poori video ka mood halka aur optimistic kar do, tones badal do." },
  { label: "Shorter Clips", prompt: "Har scene 2-3 second kar do, video thoda fast lage." },
  { label: "Punch Captions", prompt: "Har scene ka caption chhota aur punchy banao (max 6 words)." },
];

interface ChatPanelProps {
  messages: ChatMessage[];
  sending: boolean;
  model: string;
  hasKeys: boolean;
  onSend: (text: string) => void;
  onOpenSettings: () => void;
}

export function ChatPanel({ messages, sending, model, hasKeys, onSend, onOpenSettings }: ChatPanelProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, sending]);

  const submit = () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    onSend(text);
  };

  return (
    <section className="glass-soft flex max-h-[68vh] flex-col overflow-hidden lg:sticky lg:top-[76px] lg:h-[calc(100vh-92px)] lg:max-h-none">
      <header className="flex items-center justify-between gap-2 border-b border-white/5 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-400/10 text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold leading-tight">Director chat</p>
            <p className="truncate text-[10px] text-white/40">
              {sending ? "soch raha hai..." : hasKeys ? `AI: ${model}` : "Offline storyboard mode"}
            </p>
          </div>
        </div>
        {!hasKeys ? (
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 rounded-full border border-amber-400/25 bg-amber-400/10 px-2 py-1 text-[10px] font-medium text-amber-300 hover:bg-amber-400/20"
          >
            Add key
          </button>
        ) : null}
      </header>

      <div ref={scrollRef} className="flex-1 space-y-2 overflow-y-auto no-scrollbar px-3 py-3">
        {messages.length === 0 ? (
          <div className="py-6 text-center">
            <p className="mx-auto max-w-[230px] text-xs leading-relaxed text-white/40">
              Prompt bhejo ya chip tap karo — jaise “scene 2 ko rainy morning kar do”.
            </p>
          </div>
        ) : null}

        {messages.map((message) => (
          <div
            key={message.id}
            className={message.role === "user" ? "flex justify-end" : "flex justify-start"}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                message.role === "user"
                  ? "bg-amber-400/15 text-amber-50 ring-1 ring-amber-400/20"
                  : "glass-soft text-white/75"
              }`}
            >
              <p>{message.text}</p>
              {message.model ? (
                <p className="mt-1 text-[9px] uppercase tracking-wider text-white/30">{message.model}</p>
              ) : null}
            </div>
          </div>
        ))}

        {sending ? (
          <div className="flex justify-start">
            <div className="glass-soft flex items-center gap-1.5 px-3 py-2.5">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-400" />
            </div>
          </div>
        ) : null}
      </div>

      <div className="border-t border-white/5 px-2.5 py-2">
        <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={sending}
              onClick={() => onSend(chip.prompt)}
              className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-white/65 transition-colors hover:border-amber-400/30 hover:text-white disabled:opacity-40"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="flex items-center gap-1.5"
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Prompt ya edit batao..."
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-amber-400/40 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-amber-400 text-stone-950 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
