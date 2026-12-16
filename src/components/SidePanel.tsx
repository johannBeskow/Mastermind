import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";

interface SidePanelProps {
  id: string;
  title: string;
  open: boolean;
  onToggle: () => void;
  /** Which side of the board the panel sits on; the collapsed strip faces the board. */
  side: "left" | "right";
  /** Expanded width on desktop, in px. */
  width: number;
  /** Shown in the header only while expanded. */
  extra?: ReactNode;
  children: ReactNode;
}

function Chevron({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 shrink-0 text-ink-soft transition-transform duration-300 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/**
 * Collapsible side panel used by the helper and the history.
 * - Desktop: collapsed it is a vertical strip with the title; expanding widens
 *   it away from the board and moves the title bar to the top.
 * - Mobile: a regular header that expands downwards.
 */
export default function SidePanel({ id, title, open, onToggle, side, width, extra, children }: SidePanelProps) {
  const { t } = useTranslation();
  const name = title.toLowerCase();
  // The arrow points the way the panel will move.
  const stripArrow = side === "right" ? "-rotate-90" : "rotate-90";

  return (
    <div
      className={[
        "relative flex w-full overflow-hidden rounded-2xl border border-line bg-board lg:min-h-56",
        "lg:transition-[width,max-height] lg:duration-300 lg:ease-out",
        side === "left" ? "lg:justify-end" : "lg:justify-start",
        open ? "lg:max-h-[1200px] lg:w-[var(--panel-w)]" : "lg:max-h-56 lg:w-11",
      ].join(" ")}
      style={{ "--panel-w": `${width}px` } as CSSProperties}
    >
      {/* Vertical strip: desktop, collapsed only */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
        title={t("panel.show", { name })}
        tabIndex={open ? -1 : 0}
        className={[
          "absolute inset-y-0 z-10 hidden w-11 flex-col items-center gap-3 bg-board py-4 outline-none transition-opacity duration-200 hover:bg-row-active focus-visible:bg-row-active lg:flex",
          side === "left" ? "right-0" : "left-0",
          open ? "pointer-events-none opacity-0" : "opacity-100 delay-150",
        ].join(" ")}
      >
        <Chevron className={stripArrow} />
        <span className="font-bold text-ink [writing-mode:vertical-rl]">{title}</span>
      </button>

      {/* Header + body. Fixed width on desktop so the text doesn't reflow while the width animates. */}
      <div
        className={[
          "w-full shrink-0 transition-opacity duration-300 lg:w-[var(--panel-w)]",
          open ? "opacity-100 delay-100" : "lg:pointer-events-none lg:opacity-0",
        ].join(" ")}
      >
        <div
          className={[
            "flex items-center gap-3 px-4 py-3 transition-transform duration-300 ease-out",
            open ? "translate-y-0" : "lg:-translate-y-4",
          ].join(" ")}
        >
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={id}
            className="font-bold text-ink outline-none focus-visible:underline"
          >
            {title}
          </button>
          <div
            className={[
              "ml-auto flex items-center transition-all duration-300",
              open ? "translate-x-0 opacity-100 delay-150" : "pointer-events-none translate-x-2 opacity-0",
            ].join(" ")}
          >
            {open && extra}
          </div>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={id}
            aria-label={open ? t("panel.hide", { name }) : t("panel.show", { name })}
            className="rounded-md p-1 outline-none hover:bg-row-active focus-visible:bg-row-active"
          >
            <Chevron className={open ? `rotate-180 ${side === "right" ? "lg:rotate-90" : "lg:-rotate-90"}` : ""} />
          </button>
        </div>

        <div
          id={id}
          className={[
            "grid transition-[grid-template-rows] duration-300",
            open ? "grid-rows-[1fr]" : "grid-rows-[0fr] lg:grid-rows-[1fr]",
          ].join(" ")}
        >
          <div className="overflow-hidden border-t border-line" inert={!open}>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
