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