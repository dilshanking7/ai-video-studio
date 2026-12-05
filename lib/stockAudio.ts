export type SfxKind = "pop" | "whoosh" | "soft" | "bass-drop";

export interface StockTrack {
  id: string;
  title: string;
  kind: "bgm" | "sfx";
  url: string;
  source: string;
}

/**
 * Koi external music library ka URL hardcode nahi kiya kyunki woh hotlink block
 * kar dete hain (verify karne par 403 aaya). Isliye BGM/SFX browser ke WebAudio se
 * generate hote hain — royalty-free, offline, zero API key. Agar aap apna licensed
 * URL pass karein to wahi use hota hai (audioTracks[].url).
 */
export const STOCK_TRACKS: StockTrack[] = [
  { id: "bgm-calm", title: "Calm pad (generated)", kind: "bgm", url: "synth:bgm-calm", source: "WebAudio synth" },
  { id: "bgm-hype", title: "Hype pulse (generated)", kind: "bgm", url: "synth:bgm-hype", source: "WebAudio synth" },
  { id: "sfx-pop", title: "Pop (generated)", kind: "sfx", url: "synth:pop", source: "WebAudio synth" },
  { id: "sfx-whoosh", title: "Whoosh (generated)", kind: "sfx", url: "synth:whoosh", source: "WebAudio synth" },
];

export function isSynthTrack(url: string): boolean {
  return url.startsWith("synth:");
}

export function createBgmAudio(
  audioContext: AudioContext,
  destination: AudioNode,
  options: { kind?: string; volume?: number } = {}
) {
  const master = audioContext.createGain();
  master.gain.value = options.volume ?? 0.18;
  master.connect(destination);

  const oscillators: OscillatorNode[] = [];
  const now = audioContext.currentTime;

  if (options.kind === "bgm-hype") {
    [110, 164.81, 220].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      oscillator.type = index === 2 ? "sawtooth" : "triangle";
      oscillator.frequency.value = frequency;
      const filter = audioContext.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900 + index * 300;
      const gain = audioContext.createGain();
      gain.gain.value = 0.05 / (index + 1);
      oscillator.connect(filter).connect(gain).connect(master);
      oscillator.start(now);
      oscillators.push(oscillator);
    });
  } else {
    [220, 277.18, 329.63, 440].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      oscillator.type = index % 2 === 0 ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      const gain = audioContext.createGain();
      gain.gain.value = 0.035 / (index + 1);
      oscillator.connect(gain).connect(master);
      oscillator.start(now);
      oscillators.push(oscillator);
    });
  }

  const lfo = audioContext.createOscillator();
  lfo.frequency.value = 0.06;
  const lfoGain = audioContext.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(master.gain);
  lfo.start(now);
  oscillators.push(lfo);

  return () => oscillators.forEach((oscillator) => oscillator.stop());
}

export function createSfxBuffer(audioContext: AudioContext, kind: SfxKind): AudioBuffer {
  const duration = kind === "whoosh" ? 0.32 : kind === "bass-drop" ? 0.5 : 0.14;
  const buffer = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate * duration), audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  const now = audioContext.currentTime;

  if (kind === "whoosh") {
    for (let index = 0; index < data.length; index++) {
      const progress = index / data.length;
      data[index] = (Math.random() * 2 - 1) * Math.sin(Math.PI * progress) * (1 - progress * 0.4);
    }
  } else if (kind === "bass-drop") {
    for (let index = 0; index < data.length; index++) {
      const progress = index / data.length;
      const frequency = 160 * Math.pow(0.25, progress);
      data[index] = Math.sin(2 * Math.PI * frequency * (index / audioContext.sampleRate)) * (1 - progress) * 0.9;
    }
  } else {
    const frequency = kind === "pop" ? 640 : 300;
    for (let index = 0; index < data.length; index++) {
      const progress = index / data.length;
      data[index] = Math.sin(2 * Math.PI * frequency * progress) * (1 - progress) * (1 - progress);
    }
  }

  return buffer;
}
