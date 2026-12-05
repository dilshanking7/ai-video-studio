"use client";

import { useRouter } from "next/navigation";
import { ImagePlus, ShieldCheck, Sparkles, UploadCloud, Wand2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PromptBox, type PromptImage } from "@/components/PromptBox";
import { TemplateGrid } from "@/components/TemplateGrid";
import { templateProject, createProjectFromPrompt } from "@/lib/storyboard";
import { saveProject, setActiveProject } from "@/lib/store";
import { TEMPLATES } from "@/lib/templates";

const SUGGESTIONS = [
  "A rainy city walk at night, neon reflections, 4 shots, moody and cinematic",
  "A morning routine for a student, cozy desk light, 3 shots, calm and productive",
  "A dog running on a beach at sunset, slow motion, 3 shots, joyful",
];

export default function HomePage() {
  const router = useRouter();

  const openProject = (project: ReturnType<typeof createProjectFromPrompt>) => {
    saveProject(project);
    setActiveProject(project.id);
    router.push(`/studio?id=${project.id}`);
  };

  const handleCreate = async (prompt: string, image: PromptImage | null) => {
    const project = createProjectFromPrompt("Naya video", prompt || "A short cinematic teaser");
    if (image && project.scenes[0]) {
      project.scenes[0] = {
        ...project.scenes[0],
        imageUrl: image.url,
        caption: prompt.slice(0, 120) || project.scenes[0].caption,
      };
    }
    openProject(project);
  };

  const handleTemplate = (template: (typeof TEMPLATES)[number]) => {
    openProject(templateProject(template, template.name));
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-amber-500/10 blur-[120px] animate-pulse-glow" />
        <div className="absolute -right-24 top-1/3 h-[360px] w-[360px] rounded-full bg-emerald-500/10 blur-[120px]" />
      </div>

      <Navbar />

      <main className="relative mx-auto max-w-6xl px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        <section className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/5 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            100% free · runs in your browser
          </span>

          <h1 className="font-display mt-5 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Aapki idea. Ek video.
            <br />
            <span className="text-gradient">Bina upload ke.</span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/55 sm:text-base">
            Prompt likho, image attach karo — scenes, captions aur export tak sab browser me. AI storyboard ya
            apna camera roll, dono chalega.
          </p>

          <div className="mt-7 w-full max-w-3xl">
            <PromptBox onSubmit={handleCreate} />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/40">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-400/80" /> Groq ya Gemini key do to AI write karega
            </span>
            <span className="hidden h-3 w-px bg-white/10 sm:block" />
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/80" /> Kuch upload nahi hota
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            {SUGGESTIONS.slice(0, 3).map((suggestion) => (
              <button
                key={suggestion.slice(0, 24)}
                type="button"
                onClick={() => void handleCreate(suggestion, null)}
                className="glass-soft max-w-[240px] truncate px-3 py-2 text-left text-[11px] text-white/55 transition-colors hover:border-amber-400/30 hover:text-white/85"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </section>

        <section id="templates" className="mt-20 scroll-mt-24 sm:mt-28">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-amber-400/80">Templates</p>
              <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
                Kuch shuru ke liye ready
              </h2>
            </div>
            <span className="hidden items-center gap-1.5 text-xs text-white/40 sm:flex">
              <Wand2 className="h-3.5 w-3.5" /> Click karo, phir edit karo
            </span>
          </div>

          <div className="mt-5">
            <TemplateGrid onPick={handleTemplate} />
          </div>
        </section>

        <section id="how" className="mt-20 scroll-mt-24 sm:mt-28">
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Kaise kaam karta hai</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { icon: Wand2, title: "Prompt ya template", text: "Socho likho, image bhej do, ya ready template chuno." },
              { icon: Sparkles, title: "Scenes banti hain", text: "Storyboard banega — duration, tone, caption, sab tayyar." },
              { icon: UploadCloud, title: "Preview + export", text: "Live player, chat se edit, phir video download." },
            ].map((item) => (
              <div key={item.title} className="glass-soft p-4">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-400/10 text-amber-300">
                  <item.icon className="h-4 w-4" />
                </span>
                <p className="mt-3 text-sm font-semibold">{item.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-white/45">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="mt-20 border-t border-white/5 pt-6 text-[11px] leading-relaxed text-white/35">
          <p className="flex flex-wrap items-center gap-1.5">
            <ImagePlus className="h-3.5 w-3.5" />
            Made for people who like making things. AI key apni hi hai — yeh app key kuch bhi share nahi karta.
          </p>
        </footer>
      </main>
    </div>
  );
}
