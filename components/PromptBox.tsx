"use client";

import { useRef, useState, type CSSProperties } from "react";
import { ImagePlus, Mic, Send, X } from "lucide-react";

export interface PromptImage {
  url: string;
  name: string;
}

interface PromptBoxProps {
  onSubmit: (prompt: string, image: PromptImage | null) => void | Promise<void>;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  onNotify?: (message: string) => void;
}

const MAX_IMAGE_BYTES = 1_500_000;

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: { results?: any[] }) => void) | null;
  start: () => void;
}

export function PromptBox({ onSubmit, placeholder, disabled, compact = false, onNotify }: PromptBoxProps) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<PromptImage | null>(null);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify?.("Sirf image attach ho sakti hai (JPG/PNG/WebP).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onNotify?.("Yeh image thodi bhari hai — chhoti image (under 1.5MB) try karo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage({ url: String(reader.result), name: file.name });
    reader.onerror = () => onNotify?.("Image padhi nahi ja paayi — dobara try karo.");
    reader.readAsDataURL(file);
  };

  const clearImage = () => setImage(null);

  const startListening = () => {
    const SpeechRecognitionImpl =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition;

    if (!SpeechRecognitionImpl) {
      onNotify?.("Is browser me voice input nahi hai — type kar do, koi baat nahi.");
      return;
    }

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) setText((prev) => `${prev} ${transcript}`.trim());
    };

    recognition.start();
  };

  const submit = async () => {
    const trimmed = text.trim();
    if (!trimmed && !image) return;
    if (disabled || busy) return;

    setBusy(true);
    try {
      await onSubmit(trimmed, image);
      setText("");
      clearImage();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`glass w-full rounded-3xl p-2 transition-all focus-within:border-amber-400/40 focus-within:ring-4 focus-within:ring-amber-400/10 ${
        compact ? "sm:rounded-2xl" : "sm:rounded-[28px]"
      }`}
    >
      <div className="flex items-end gap-1.5">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach image"
          title="Image attach karo"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => pickImage(event.target.files?.[0])}
        />

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          rows={1}
          placeholder={placeholder ?? "Describe your video... e.g. a rain city walk at night, 4 shots"}
          className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none sm:text-base"
          style={{ fieldSizing: "content" } as CSSProperties}
        />

        <button
          type="button"
          onClick={startListening}
          aria-label="Voice prompt"
          title="Bol kar prompt do"
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors ${
            listening ? "bg-rose-500/20 text-rose-300" : "text-white/60 hover:bg-white/10 hover:text-white"
          }`}
        >
          <Mic className={`h-5 w-5 ${listening ? "animate-pulse" : ""}`} />
        </button>

        <button
          type="button"
          onClick={() => void submit()}
          disabled={disabled || busy || (!text.trim() && !image)}
          aria-label="Create video"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400 text-stone-950 transition-all hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-5 w-5" />
        </button>
      </div>

      {image ? (
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-xs text-white/70">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="" className="h-8 w-8 rounded-lg object-cover" />
          <span className="min-w-0 flex-1 truncate">{image.name}</span>
          <button type="button" onClick={clearImage} aria-label="Remove image" className="rounded p-1 hover:bg-white/10">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
