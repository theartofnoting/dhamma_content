import { ArrowUp } from "lucide-react";
import { useEffect, useState } from "react";

interface BackToTopButtonProps {
  label: string;
  hasAudioDock: boolean;
}

export function BackToTopButton({
  label,
  hasAudioDock,
}: BackToTopButtonProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={label}
      title={label}
      className={`fixed right-4 z-30 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)]/95 px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-[0_6px_20px_rgba(24,41,34,0.08)] backdrop-blur-md transition-all duration-150 hover:border-[var(--accent)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] sm:right-6 whitespace-nowrap ${
        hasAudioDock ? "bottom-[9.5rem] sm:bottom-24" : "bottom-6"
      }`}
    >
      <ArrowUp className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
