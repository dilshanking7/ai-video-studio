"use client";

import { useEffect, useState } from "react";
import { KeyRound, X } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function SettingsModal({ open, onClose, onSaved }: SettingsModalProps) {
  const [groq, setGroq] = useState("");
  const [gemini, setGemini] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setGroq(window.localStorage.getItem("avs.groq") ?? "");
    setGemini(window.localStorage.getItem("avs.gemini") ?? "");
    setSaved(false);
  }, [open]);

  if (!open) return null;

  const save = () => {
    window.localStorage.setItem("avs.groq", groq.trim());
    window.localStorage.setItem("avs.gemini", gemini.trim());
    setSaved(true);
    onSaved();
    window.setTimeout(onClose, 600);
  };

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 px-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="glass w-full max-w-md p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">AI key (BYOK)</p>
            <p className="mt-1 text-[11px] leading-relaxed text-white/45">
              Apni free key daalo — yeh browser me hi rehti hai, server pe nahi jaati.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="text-[11px] text-white/50">Groq key</span>
            <input
              value={groq}
              onChange={(event) => setGroq(event.target.value)}
              type="password"
              autoComplete="off"
              placeholder="gsk_..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-white/25 focus:border-amber-400/40 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-white/50">Gemini key</span>
            <input
              value={gemini}
              onChange={(event) => setGemini(event.target.value)}
              type="password"
              autoComplete="off"
              placeholder="AIza..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-white/25 focus:border-amber-400/40 focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl bg-emerald-400/5 px-3 py-2 text-[11px] leading-relaxed text-emerald-200/80">
          <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            Free tier kaafi hai. Key galat ya expire hone par friendly error milega, app kahan nahi phansega.
          </p>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost !py-2 text-xs">
            Cancel
          </button>
          <button type="button" onClick={save} className="btn-primary !py-2 text-xs">
            {saved ? "Saved ✓" : "Save key"}
          </button>
        </div>
      </div>
    </div>
  );
}
