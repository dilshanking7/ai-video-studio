# AI Video Studio

Prompt se video: storyboard, live Remotion preview, chat se edit, aur export — sab browser me, free.

- Next.js (App Router) + TypeScript + Tailwind, static export (server ki zarurat nahi)
- Remotion Player se live 9:16 / 16:9 preview
- AI: Groq ya Gemini free tier (apni key, BYOK). Key na ho to offline storyboard bhi chalta hai
- Captions scene text se (auto), export MediaRecorder se WebM + halka ambient audio bed
- Saara data local storage me — kuch upload nahi hota

## Chalane ka tareeka

```bash
export PATH="$HOME/.hermes/tools/node-26.12.1-linux-x64/bin:$PATH"
npm install
npm run dev
```

Production build:

```bash
npm run build
npx serve out   # ya kisi bhi static host pe
```

GitHub pe push karte hi Actions build karke GitHub Pages pe deploy kar deta hai
(`/ai-video-studio` subpath ke saath).

## Notes / limits

- MP4 export abhi nahi: ffmpeg.wasm ke liye COOP/COEP headers chahiye jo Pages nahi bhejta — abhi WebM.
- Video/audio file attach abhi nahi (sirf image). Whisper captions wired nahi (scene text se captions aate hain).
- Accounts/cloud sync nahi — projects browser ke localStorage me.

Details: [ARCHITECTURE_AND_GUIDE.md](ARCHITECTURE_AND_GUIDE.md)