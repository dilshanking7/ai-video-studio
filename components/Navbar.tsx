import Link from "next/link";

export function Navbar() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-4">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0c0c0f]/70 px-3 py-2.5 backdrop-blur-xl sm:px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-400 text-stone-950 shadow-glow">
            <svg viewBox="0 0 24 24" className="h-4 w-4 translate-x-[1px]" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13l11-6.5-11-6.5Z" />
            </svg>
          </span>
          <span className="font-display text-sm font-semibold tracking-tight sm:text-base">
            Video<span className="text-amber-400">Studio</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 text-sm text-white/60 sm:flex">
          <a href="#templates" className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/5 hover:text-white">
            Templates
          </a>
          <a href="#how" className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/5 hover:text-white">
            How it works
          </a>
          <a
            href="https://github.com/dilshanking7/ai-video-studio"
            target="_blank"
            rel="noreferrer"
            className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/5 hover:text-white"
          >
            GitHub
          </a>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/studio" className="btn-primary !px-4 !py-2 text-sm">
            Open studio
          </Link>
        </div>
      </nav>
    </header>
  );
}
