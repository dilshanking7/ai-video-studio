 "use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { ArrowLeft, Clapperboard, Download, Film, Loader2, MonitorPlay, Settings2, UploadCloud } from "lucide-react";
import { StudioPlayer } from "@/components/studio/StudioPlayer";
import { ChatPanel } from "@/components/studio/ChatPanel";
import { SceneTimeline } from "@/components/studio/SceneTimeline";
import { SettingsModal } from "@/components/studio/SettingsModal";
import { UploadPanel } from "@/components/UploadPanel";
import { SegmentedVideo } from "@/components/SegmentedVideo";
import { readKeySummary, requestScenes } from "@/lib/ai";
import { addAsset, assetError } from "@/lib/assets";
import { extractAudioTrack } from "@/lib/audio-extract";
import { runAutoEdit } from "@/lib/auto-edit";
import { createProjectFromPrompt, totalDuration } from "@/lib/storyboard";
import { exportVideo, downloadBlob } from "@/lib/canvas-export";
import { friendlyError } from "@/lib/errors";
import { getActiveProjectId, getProject, saveProject, setActiveProject } from "@/lib/store";
import { requestTimelineEdit } from "@/lib/aiDirector";
  import { timelineFromAutoEdit, timelineToScenes } from "@/lib/timeline";
  import { uid, type Asset, type ChatMessage, type Project } from "@/lib/types";

type Toast = { id: number; text: string; tone: "ok" | "error" };

function StudioInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const playerRef = useRef<PlayerRef | null>(null);

  const [project, setProject] = useState<Project | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const assetsRef = useRef<Asset[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasKeys, setHasKeys] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportFormat, setExportFormat] = useState<"mp4" | "webm">("mp4");
  const [voiceover, setVoiceover] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busyLabel, setBusyLabel] = useState("");
  const [autoEditBusy, setAutoEditBusy] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const id = searchParams.get("id");
    const existing = id ? getProject(id) : getProject(getActiveProjectId());

    if (existing) {
      setProject(existing);
      setSelectedId(existing.scenes[0]?.id ?? null);
      return;
    }

    const fresh = createProjectFromPrompt(
      "Naya video",
      "A calm sunrise over a coastal town, three slow shots, cinematic and warm"
    );
    saveProject(fresh);
    setActiveProject(fresh.id);
    setProject(fresh);
    setSelectedId(fresh.scenes[0]?.id ?? null);
  }, [searchParams, router]);

  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => saveProject(project), 400);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const sync = () => setHasKeys(readKeySummary().groq || readKeySummary().gemini);
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (text: string, tone: "ok" | "error" = "ok") => setToast({ id: Date.now(), text, tone });

  const runAutoEditFlow = useCallback(
    async (videoAsset: Asset, audioAsset: Asset | null) => {
      if (!project || autoEditBusy) return;
      setAutoEditBusy(true);
      setBusyLabel("Auto-edit shuru...");
      let extractedUrl: string | null = null;

      try {
        let audioUrl = audioAsset?.url ?? null;
        if (!audioUrl) {
          setBusyLabel("Video se audio nikaal raha hai...");
          const extracted = await extractAudioTrack(videoAsset.url);
          extractedUrl = extracted.url;
          audioUrl = extracted.url;
        }

        const groqKey = typeof window !== "undefined" ? window.localStorage.getItem("avs.groq") ?? "" : "";
        const result = await runAutoEdit({
          audioUrl,
          videoAssetId: videoAsset.id,
          groqKey,
          onProgress: setBusyLabel,
        });

        const { timeline, scenes: timelineScenes } = timelineFromAutoEdit({
          kept: result.keptCuts,
          transcript: result.transcript,
          words: result.words,
          aspectRatio: project?.ratio ?? "9:16",
          videoAssetId: videoAsset.id,
        });

        setProject((prev) =>
          prev
            ? {
                ...prev,
                scenes: timelineScenes,
                timeline,
                name: `${prev.name} · auto edit`,
                background: prev.background ?? "none",
              }
            : prev
        );
        setSelectedId(timelineScenes[0]?.id ?? null);
        notify(
          result.warning
            ? `${result.scenes.length} clips bane. ${result.warning}`
            : `${result.scenes.length} clips bane — silence cut ho gaya, captions ke saath.`
        );
      } catch (error) {
        notify(friendlyError(error, "export"), "error");
      } finally {
        setAutoEditBusy(false);
        setBusyLabel("");
        if (extractedUrl) {
          URL.revokeObjectURL(extractedUrl);
          extractedUrl = null;
        }
      }
    },
    [project, autoEditBusy]
  );

  const handleFiles = useCallback(
    (files: File[]) => {
      const accepted: Asset[] = [];
      for (const file of files) {
        const error = assetError(file);
        if (error) {
          notify(error, "error");
          continue;
        }
        accepted.push(addAsset(file));
      }
      if (accepted.length === 0) return;

      const next = [...assetsRef.current, ...accepted];
      assetsRef.current = next;
      setAssets(next);

      const videoAsset = accepted.find((asset) => asset.kind === "video");
      if (videoAsset) {
        const audioAsset = accepted.find((asset) => asset.kind === "audio") ?? null;
        void runAutoEditFlow(videoAsset, audioAsset);
        return;
      }
      notify(`${accepted.length} file add ho gayi. Auto-edit ke liye video chahiye.`);
    },
    [notify, runAutoEditFlow]
  );

  const changeBackground = (type: "original" | "blur" | "gradient" | "image") => {
    setProject((prev) => {
      if (!prev?.timeline) return prev;
      const value =
        type === "gradient"
          ? "#111827"
          : type === "image"
            ? assets[0]?.url ?? ""
            : "";
      return {
        ...prev,
        timeline: {
          ...prev.timeline,
          backgroundConfig: { type, value },
        },
      };
    });
  };

  const removeAsset = useCallback((id: string) => {
    const next = assetsRef.current.filter((asset) => asset.id !== id);
    assetsRef.current = next;
    setAssets(next);
    setProject((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((scene) =>
              scene.assetId === id ? { ...scene, assetId: undefined, videoStart: undefined } : scene
            ),
          }
        : prev
    );
  }, []);

  const handleSend = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || sending || !project) return;

      const history = messages.slice(-8).map((message) => ({ role: message.role, text: message.text }));
      setMessages((prev) => [...prev, { id: uid("m"), role: "user", text, at: Date.now() }]);
      setSending(true);

      try {
        const groqKey = typeof window !== "undefined" ? window.localStorage.getItem("avs.groq") ?? "" : "";
        const geminiKey = typeof window !== "undefined" ? window.localStorage.getItem("avs.gemini") ?? "" : "";
        const looksLikeEdit =
          /slow|blur|background|caption|green|zoom|punch|fast|clip [1-9]|highlight|color|emo/i.test(text);

        if (project.timeline && looksLikeEdit) {
          const edit = await requestTimelineEdit({
            timeline: project.timeline,
            instruction: text,
            history,
            provider: groqKey ? "groq" : geminiKey ? "gemini" : null,
            apiKey: groqKey || geminiKey,
          });
          const videoAssetId = project.scenes.find((scene) => scene.assetId)?.assetId;
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  timeline: edit.timeline,
                  scenes: timelineToScenes(edit.timeline, videoAssetId),
                }
              : prev
          );
          setSelectedId(edit.timeline.clips[0]?.id ?? null);
          setMessages((prev) => [
            ...prev,
            {
              id: uid("m"),
              role: "assistant",
              text: edit.message,
              at: Date.now(),
              model: `timeline:${edit.source}`,
            },
          ]);
          return;
        }

        const result = await requestScenes(project, text, history);
        setProject((prev) => (prev ? { ...prev, scenes: result.scenes } : prev));
        setSelectedId(result.scenes[0]?.id ?? null);
        setMessages((prev) => [
          ...prev,
          { id: uid("m"), role: "assistant", text: result.message, at: Date.now(), model: result.model },
        ]);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Kuch chalta nahi laga, dobara try karo.";
        setMessages((prev) => [...prev, { id: uid("m"), role: "assistant", text: message, at: Date.now() }]);
        notify(message, "error");
      } finally {
        setSending(false);
      }
    },
    [messages, project, sending, notify]
  );

  const handleExport = async () => {
    if (!project || exporting) return;
    setExporting(true);
    setProgress(0.02);

    try {
      const result = await exportVideo({
        scenes: project.scenes,
        assets,
        showCaption: project.autoCaptions,
        duration: totalDuration(project),
        onProgress: (value) => setProgress(value),
        format: exportFormat,
      });

      const safeName =
        project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "video";
      const extension = result.format === "mp4" ? "mp4" : "webm";
      downloadBlob(result.blob, `${safeName}.${extension}`);

      notify(
        result.format === "mp4"
          ? "MP4 ready — download shuru ho gaya."
          : "MP4 nahi ban paya is browser me, to WebM mila — download shuru."
      );
    } catch (error) {
      notify(friendlyError(error, "export"), "error");
    } finally {
      setExporting(false);
      setProgress(0);
    }
  };

  const toggleRatio = (ratio: "9:16" | "16:9") => {
    setProject((prev) => (prev ? { ...prev, ratio } : prev));
  };

  const totalSeconds = project ? totalDuration(project) : 0;
  const hasVideo = assets.some((asset) => asset.kind === "video");

  return (
    <div className="min-h-screen bg-obsidian">
      <header className="sticky top-0 z-40 border-b border-white/5 bg-[#09090b]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1400px] items-center gap-2 px-3 py-2 sm:px-5">
          <Link
            href="/"
            aria-label="Back to home"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <input
            value={project?.name ?? ""}
            onChange={(event) => setProject((prev) => (prev ? { ...prev, name: event.target.value } : prev))}
            aria-label="Project name"
            className="min-w-0 flex-1 truncate bg-transparent text-sm font-semibold focus:outline-none"
          />

          <div className="hidden items-center gap-0.5 rounded-lg border border-white/10 p-0.5 sm:flex">
            {(["9:16", "16:9"] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => toggleRatio(ratio)}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  project?.ratio === ratio ? "bg-amber-400/20 text-amber-200" : "text-white/45 hover:text-white/80"
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={async () => {
              if (voiceover) {
                window.speechSynthesis?.cancel();
                setVoiceover(false);
                return;
              }
              const { isSpeechAvailable, speakScenes } = await import("@/lib/tts");
              if (!isSpeechAvailable()) return;
              setVoiceover(true);
              speakScenes(project?.scenes ?? [], {
                onEnd: () => setVoiceover(false),
                onError: () => setVoiceover(false),
              });
            }}
            title="Voiceover: scene narration bol ke chillati hai"
            className={`hidden rounded-lg border px-2 py-1.5 text-[11px] sm:block ${
              voiceover
                ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
                : "border-white/10 text-white/45 hover:text-white/80"
            }`}
          >
            {voiceover ? "🔊 On" : "🔇 Voiceover"}
          </button>

          <button
            type="button"
            onClick={() => setProject((prev) => (prev ? { ...prev, autoCaptions: !prev.autoCaptions } : prev))}
            className={`hidden rounded-lg border px-2 py-1.5 text-[11px] transition-colors sm:block ${
              project?.autoCaptions
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                : "border-white/10 text-white/45 hover:text-white/80"
            }`}
          >
            Captions
          </button>

          <button
            type="button"
            onClick={() => setExportFormat((prev) => (prev === "mp4" ? "webm" : "mp4"))}
            title={exportFormat === "mp4" ? "MP4 export — click kar ke WebM" : "WebM export — click kar ke MP4"}
            className="hidden rounded-lg border border-white/10 px-2 py-1.5 text-[11px] font-medium text-white/50 transition-colors hover:text-white md:block"
          >
            {exportFormat.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-stone-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {exporting ? "Exporting" : "Export"}
            <span className="text-[9px] font-normal text-stone-900/60">v0.6</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-3 pb-24 pt-3 sm:px-5 lg:pt-5">
        {!project ? (
          <div className="glass grid place-items-center py-24 text-sm text-white/50">Loading project...</div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[11px] text-white/40">
              <span className="inline-flex items-center gap-1.5">
                <Clapperboard className="h-3.5 w-3.5" /> {project.scenes.length} scenes
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span>{totalSeconds}s total</span>
              <span className="h-3 w-px bg-white/10" />
              <span>{project.ratio}</span>
              <span className="h-3 w-px bg-white/10" />
              <span className="inline-flex items-center gap-1.5">
                <MonitorPlay className="h-3.5 w-3.5" /> live preview
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span className="inline-flex items-center gap-1.5">
                <Film className="h-3.5 w-3.5" /> {assets.length} file
              </span>
            </div>

              <div className="mb-3 flex flex-wrap items-center gap-2 px-1">
                <label className="text-[11px] text-white/45">Background:</label>
                <select
                  value={project.timeline?.backgroundConfig.type ?? "original"}
                  onChange={(event) =>
                    changeBackground(event.target.value as "original" | "blur" | "gradient" | "image")
                  }
                  className="rounded-lg border border-white/10 bg-zinc-900/80 px-2 py-1 text-[11px] text-white/80"
                >
                  <option value="original">original</option>
                  <option value="blur">blur</option>
                  <option value="gradient">gradient</option>
                  <option value="image">image</option>
                </select>
                {project.timeline ? (
                  <span className="text-[11px] text-white/35">
                    {project.timeline.clips.length} clips · {project.timeline.captions.length} words ·{" "}
                    {project.timeline.durationInFrames} frames
                  </span>
                ) : null}
              </div>

              {project.timeline && project.timeline.backgroundConfig.type !== "original" ? (() => {
                const previewAsset = assets.find((asset) => asset.kind === "video");
                if (!previewAsset) return null;
                return (
                  <div className="glass mb-3 flex items-center gap-3 p-2">
                    <div className="h-24 w-14 overflow-hidden rounded-lg">
                      <SegmentedVideo
                        src={previewAsset.url}
                        background={project.timeline.backgroundConfig.type}
                        backgroundValue={project.timeline.backgroundConfig.value}
                      />
                    </div>
                    <p className="text-[11px] leading-relaxed text-white/50">
                      MediaPipe se live cutout preview — speaker ke peeche blur/gradient/image.
                      Export abhi original background ke saath aata hai (cutout export agla step).
                    </p>
                  </div>
                );
              })() : null}

            <UploadPanel
              assets={assets}
              busy={autoEditBusy}
              progressLabel={busyLabel}
              autoEditBusy={autoEditBusy}
              hasVideo={hasVideo}
              onFiles={handleFiles}
              onRemoveAsset={removeAsset}
              onAutoEdit={() => {
                const video = assetsRef.current.find((asset) => asset.kind === "video");
                const audio = assetsRef.current.find((asset) => asset.kind === "audio") ?? null;
                if (video) void runAutoEditFlow(video, audio);
                else notify("Pehle koi video upload karo.", "error");
              }}
            />

            <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px]">
              <div className="flex min-w-0 flex-col gap-3">
                <div className="flex justify-center">
                  <StudioPlayer project={project} playerRef={playerRef} assets={assets} />
                </div>

                <SceneTimeline
                  project={project}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                  onAddScene={() => void handleSend("Ek aur scene add kar jo video ko expand kare.")}
                />

                <p className="px-1 text-[11px] leading-relaxed text-white/30 lg:hidden">
                  Mobile pe: neeche chat me prompt bhejo — jaise “scene 2 ko rainy morning kar do”. Upload
                  ke baad “Auto-edit video” se poora cut ho jata hai.
                </p>
              </div>

              <ChatPanel
                messages={messages}
                sending={sending}
                model="groq"
                hasKeys={hasKeys}
                onSend={handleSend}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            </div>
          </>
        )}
      </main>

      {exporting ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 px-4 backdrop-blur-sm">
          <div className="glass w-full max-w-sm p-5 text-center">
            <p className="text-sm font-semibold">Video ban raha hai</p>
            <p className="mt-1 text-[11px] text-white/45">
              {exportFormat === "mp4" ? "MP4 encode ho raha hai — screen band na karo." : "Recording chal rahi hai — screen band na karo."}
            </p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-amber-400 transition-all duration-200"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] tabular-nums text-white/40">{Math.round(progress * 100)}%</p>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(92vw,420px)] -translate-x-1/2 px-2">
          <div
            className={`glass px-3 py-2.5 text-center text-xs leading-relaxed ${
              toast.tone === "error" ? "border-rose-400/30 bg-rose-500/10 text-rose-100" : "border-emerald-400/25 text-emerald-50"
            }`}
          >
            {toast.text}
          </div>
        </div>
      ) : null}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} onSaved={syncKeys} />
    </div>
  );

  function syncKeys() {
    const keys = readKeySummary();
    setHasKeys(keys.groq || keys.gemini);
  }
}

export default function StudioPage() {
  return (
    <Suspense fallback={<div className="grid place-items-center py-32 text-sm text-white/40">Loading studio...</div>}>
      <StudioInner />
    </Suspense>
  );
}
