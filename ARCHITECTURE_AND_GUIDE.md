# AI Video Studio — architecture & guide

Browser-only AI video creation app. Prompt → storyboard → live Remotion preview → chat edits →
export. No server, no video upload, no build step on the user's machine.

## What works today

- Home: prompt box (text + image attach + voice input), suggestion chips, template grid with CSS-animated
  live previews.
- Studio: Remotion Player preview (9:16 / 16:9), scene timeline, director chat with quick-edit chips,
  project autosave to `localStorage`, export via `MediaRecorder` (canvas video + generated ambient audio bed)
  → `.webm` download.
- AI: BYOK Groq (llama-3.3-70b-versatile, JSON mode) or Gemini 2.0 Flash. Response is validated against the
  scene schema. Without a key it falls back to a deterministic offline storyboard (still a real video,
  just not LLM-written).
- Errors: every failure path maps to a friendly Hinglish message (see `lib/errors.ts`).

## What is intentionally not done yet

- **MP4 export**: the requested `@ffmpeg/ffmpeg` (WebAssembly) path needs SharedArrayBuffer +
  COOP/COEP headers, which GitHub Pages cannot send. Shipping it broken is worse than a working WebM export.
  Next step: self-host on Cloudflare Pages/_headers or a tiny Worker that adds the headers, then add the
  ffmpeg.wasm transcode step.
- **Whisper captions**: auto captions are generated from scene text (always in sync). Real speech-to-text
  needs uploaded audio + `@xenova/transformers` (~75MB model download on first use) — not wired yet.
- **Video/audio file attachment**: images are supported (data URL, baked into the scene). Video/audio files
  are not composited yet.
- **No accounts/cloud sync**: everything is per-browser. Add a backend only when a user actually needs it.

## Project structure

```
app/
  layout.tsx            fonts, metadata, obsidian shell
  page.tsx              home: hero + prompt + templates + how-it-works
  studio/page.tsx       studio shell (Suspense boundary for useSearchParams)
components/
  Navbar.tsx
  PromptBox.tsx         text + image attach + Web Speech voice prompt
  LivePreview.tsx       CSS-animated card preview (no video needed)
  TemplateGrid.tsx      bento/masonry template cards
  studio/StudioPlayer.tsx   measures container, mounts @remotion/player
  studio/ChatPanel.tsx      message list, quick chips, composer
  studio/SceneTimeline.tsx  horizontal scene strip + add-scene
  studio/SettingsModal.tsx  Groq/Gemini BYOK keys (localStorage only)
lib/
  types.ts            Scene/Project schema + TONE_IDS
  store.ts            localStorage projects (list/save/delete/active/json)
  templates.ts        9 template definitions
  storyboard.ts       offline beat splitting + scene generation
  ai.ts               Groq/Gemini calls, JSON parsing, scene validation, offline fallback
  export.ts           MediaRecorder capture + audio bed + download helper
  errors.ts           friendly Hinglish error mapping
remotion/
  tones.ts            6 color tones (amber/emerald family)
  SceneView.tsx       one scene: gradient + glow orbs + emoji/title/prompt + caption pill
  VideoComposition.tsx  Sequence timeline, duration math
```

## Scene schema (JSON)

```json
{
  "id": "s_abc123",
  "title": "Rainy Street",
  "prompt": "a rain city walk at night, neon reflections",
  "duration": 4,
  "tone": "night",
  "emoji": "🌃",
  "caption": "Rainy street, neon reflections",
  "transition": "fade",
  "voiceover": "Rainy street, neon reflections",
  "imageUrl": "data:image/png;base64,..."
}
```

`Project` adds `id`, `name`, `ratio`, `prompt`, `scenes`, `autoCaptions`, `createdAt`, `updatedAt`.

## Design tokens

- Background `#09090B` (obsidian), cards `bg-white/[0.04]` + `backdrop-blur-xl`, 1px `rgba(255,255,255,0.10)`.
- Accent: amber `#F59E0B` (primary actions), emerald `#10B981` (success/captions). No violet/purple gradients.
- Radius: `rounded-2xl` cards, `rounded-3xl` input, `rounded-[28px]` hero input.
- Font: Inter (body), Space Grotesk (display) via `next/font/google`.
- Motion: `float-emoji`, `drift`, `shimmer`, `scan` keyframes in `app/globals.css`; preview cards loop.

## Local dev

```bash
export PATH="$HOME/.hermes/tools/node-26.12.1-linux-x64/bin:$PATH"
npm install
npm run dev        # http://localhost:3000
npm run build      # static export to out/
```

This repo is configured for static export (`output: "export"`), so it can run on GitHub Pages,
Cloudflare Pages or any static host. There is no API route to keep in sync.

## Deploy (GitHub Actions → Pages)

`.github/workflows/deploy.yml` builds and publishes `out/` to Pages on every push to `main`.
Pages must be set to Source: GitHub Actions (one-time, via repo Settings → Pages).

## Testing checklist

1. Home renders; prompt submit creates a project and lands in studio with 3–6 scenes.
2. Template click opens that template's storyboard.
3. Chat chip "Change Vibe" updates scenes without a key (offline fallback) and with a key (LLM JSON).
4. Player plays; scene timeline count matches project.
5. Export completes, progress reaches 100%, a `.webm` downloads (needs Chrome/Edge; Firefox
   `MediaRecorder` support varies).
6. Refresh keeps projects (localStorage). Clear site data resets them.

## Phase 2 — upload, auto-edit, MP4 (2026-12-05)

### Upload
- `lib/assets.ts`: file → object-URL asset (video/audio/image), 250MB limit, MIME-based kind.
- Assets live in memory for the page session only. `lib/store.ts` strips `assetId`/`videoStart`
  before writing to localStorage (blob URLs must not be persisted), so a reload shows gradient
  scenes instead of broken video.

### Auto-edit (talking head)
- `lib/audio-analysis.ts`: `computeRms` (10ms windows) → `findSilentRanges` (-40dB, min 350ms) →
  `buildKeptSegments` (min 400ms). Pure functions, tested in Node on a synthetic buffer:
  4s with two gaps produced exactly the two expected kept clips.
- `lib/auto-edit.ts`: decode audio → silence cut → optional Whisper → one scene per kept clip with
  `assetId` + `videoStart` (source offset) and `speed`/`filter`/`sfx`/`zoom` from the emotion pass.
- `lib/emotion.ts`: keyword lexicon → punch-in zoom, speed, colour grade, pop/whoosh/soft SFX.
- `lib/transcribe.ts`: `@xenova/transformers` Whisper-tiny, lazy-loaded, takes a blob URL.
- `lib/audio-extract.ts`: pulls audio out of a video (MediaElementSource → MediaRecorder) when no
  separate audio file was uploaded.
- UI: `components/UploadPanel.tsx`; the studio runs the flow automatically on upload and via the
  "Auto-edit video" button.

### Preview vs export
- `remotion/SceneView.tsx` renders the uploaded video with Remotion `<Video>` plus per-clip zoom/filter.
- `lib/canvas-export.ts` draws the same frames to a 1080x1920 canvas; for video scenes it seeks once
  per scene and then advances `currentTime += dt * speed` (no per-frame seeking).

### MP4 export
- `exportVideo({ format })` in `lib/canvas-export.ts`: `mp4` → WebCodecs `VideoEncoder` (avc1) +
  `mp4-muxer` (in-memory fast start). MP4 is video-only (no audio track) and falls back to WebM when
  avc1/VideoEncoder is unavailable (some Chromium builds ship without proprietary H.264).
- WebM path: `canvas.captureStream(30)` + WebAudio bed + per-clip SFX (pop/whoosh/soft), MediaRecorder.

### Verified vs not verified (honest)
- Verified: `npm run build` clean; a real 12s upload with three tone segments produced 3 × 3s clips,
  matching the 0-3 / 4.5-7.5 / 9-12s speech ranges; the video asset is wired into the scenes.
- NOT verified here: Whisper captions — the pipeline throws
  `TypeError: Cannot convert undefined or null to object` inside transformers.js (library/model side,
  parsing code is not the cause); and the final export blob — the export starts (AudioContext/encoder
  runs) but no completed file was captured in the headless browser. A manual click in a real
  browser is required before trusting the output.
- Not implemented: MediaPipe selfie cutout (only silence-cut auto-edit + MP4/WebM in this pass).
  No audio track in MP4.
## Phase 3 (2026-12-05) — critical fixes
- **AI director (`lib/aiDirector.ts`)**: Groq `llama-3.3-70b-versatile` + `response_format: { type: "json_object" }`; Gemini `gemini-2.5-flash` + `generationConfig.responseMimeType: "application/json"`. Failures throw `Groq/Gemini HTTP <status> <statusText>: <body>`, which the studio shows verbatim in the toast (401 invalid key vs 429 quota vs network are now distinguishable).
- **Whisper (`lib/whisperClient.ts`)**: `@xenova/transformers` removed. Groq `whisper-large-v3-turbo` via `POST https://api.groq.com/openai/v1/audio/transcriptions` with `response_format=verbose_json` + `timestamp_granularities[]=word` (twice) → word timings feed the timeline captions exactly. Fallback: Web Speech API, but only for mic input (`allowSpeech:false` for uploads so it never hangs on a mic prompt). UI text: "Transcription fail (…) — cuts bana hain, captions ke bina."
- **Preview (`remotion/SceneView.tsx`)**: kinetic captions (active word amber box + pop), top progress bar, lower-third title card (backdrop blur, spring slide/scale), bouncing emoji, spring entry blur/scale, animated SVG bars/ring shapes. `VideoComposition` passes per-clip `words` (frames relative to the clip) and `progressStart` for the global bar.
- **Chat send**: Enter on the input submits (preventDefault) in addition to the Send button. Live e2e: typed "background blur kar do" + Enter → scene 3 updated to "Cinematic And Warm Background Blur" and the offline-storyboard reply was returned (no key).
- **Verified**: `tsc` clean, `npm run build` clean, deploy success (9c39c54). Groq key check: the pasted key returned `401 invalid_api_key` — a new key is required to exercise the Groq transcription path.
