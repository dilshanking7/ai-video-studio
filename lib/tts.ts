export interface SpeakOptions {
  voice?: string;
  rate?: number;
  pitch?: number;
  onWord?: (index: number, word: string) => void;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function pickVoice(): string | undefined {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => /en-IN/i.test(voice.lang) && /female|female/i.test(voice.name))?.name ??
    voices.find((voice) => /en-IN/i.test(voice.lang))?.name ??
    voices.find((voice) => /^en/i.test(voice.lang))?.name
  );
}

export function isSpeechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

export function speakText(text: string, options: SpeakOptions = {}): () => void {
  if (!isSpeechAvailable()) {
    options.onError?.("Is browser me speech available nahi hai (Edge/Chrome me try karo).");
    return () => {};
  }

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = options.voice ?? pickVoice();
  if (voice) {
    const match = window.speechSynthesis.getVoices().find((candidate) => candidate.name === voice);
    if (match) utterance.voice = match;
  }
  utterance.rate = options.rate ?? 1.05;
  utterance.pitch = options.pitch ?? 1;

  const words = text.split(/\s+/).filter(Boolean);
  let index = 0;

  utterance.onboundary = (event: SpeechSynthesisEvent) => {
    if (event.name === "word") {
      const charIndex = Number(event.charIndex);
      const next = text.slice(0, charIndex).split(/\s+/).filter(Boolean).length;
      if (next !== index) {
        index = next;
        options.onWord?.(index, words[index] ?? "");
      }
    }
  };
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onError?.("Speech error — voiceover pause ho gaya.");

  window.speechSynthesis.speak(utterance);

  return () => {
    window.speechSynthesis.cancel();
  };
}

export function speakScenes(
  scenes: { voiceover?: string; duration?: number }[],
  options: SpeakOptions & { onSceneIndex?: (index: number) => void } = {}
): () => void {
  const cancel = () => window.speechSynthesis?.cancel();
  let sceneIndex = 0;

  const speakNext = () => {
    const scene = scenes[sceneIndex];
    if (!scene) {
      options.onEnd?.();
      return;
    }
    options.onSceneIndex?.(sceneIndex);
    const text = scene.voiceover?.trim() || "";
    if (!text) {
      sceneIndex += 1;
      window.setTimeout(speakNext, Math.max(200, (scene.duration ?? 3) * 1000));
      return;
    }
    const stop = speakText(text, {
      ...options,
      onEnd: () => {
        window.setTimeout(() => {
          sceneIndex += 1;
          speakNext();
        }, 250);
      },
    });
    // keep the per-scene cancel handle
    (stop as unknown as { __stop?: () => void }).__stop = stop;
  };

  speakNext();
  return cancel;
}
