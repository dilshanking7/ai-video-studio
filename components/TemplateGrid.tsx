import { LivePreview } from "./LivePreview";
import { TEMPLATES, Template } from "@/lib/templates";

interface TemplateGridProps {
  onPick: (template: Template) => void;
  limit?: number;
}

export function TemplateGrid({ onPick, limit }: TemplateGridProps) {
  const templates = limit ? TEMPLATES.slice(0, limit) : TEMPLATES;

  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
      {templates.map((template, index) => (
        <button
          key={template.id}
          type="button"
          onClick={() => onPick(template)}
          style={{ animationDelay: `${index * 45}ms` }}
          className="glass mb-4 block break-inside-avoid w-full overflow-hidden text-left transition-all duration-300 hover:-translate-y-1 hover:border-amber-400/30 hover:shadow-glow"
        >
          <LivePreview
            emoji={template.emoji}
            tone={template.tone}
            className={`aspect-video ${index % 3 === 0 ? "h-44" : index % 3 === 1 ? "h-36" : "h-48"}`}
          />
          <div className="flex items-start justify-between gap-2 p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{template.name}</p>
              <p className="mt-0.5 truncate text-xs text-white/45">{template.tag}</p>
            </div>
            <span className="shrink-0 rounded-full bg-white/5 px-2 py-1 text-[10px] uppercase tracking-wider text-amber-300/90">
              {template.ratio}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}
