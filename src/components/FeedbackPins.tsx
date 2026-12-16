import { useTranslation } from "react-i18next";
import type { Feedback } from "../lib/mastermind/types";

interface FeedbackPinsProps {
  columns: number;
  feedback?: Feedback;
}

/** Response pegs. Exact ones come first, then misplaced, then empty holes. */
export default function FeedbackPins({ columns, feedback }: FeedbackPinsProps) {
  const { t } = useTranslation();
  const pins = Array.from({ length: columns }, (_, i) => {
    if (!feedback) return "empty";
    if (i < feedback.exact) return "exact";
    if (i < feedback.exact + feedback.misplaced) return "misplaced";
    return "empty";
  });

  const label = feedback
    ? t("board.feedback", { exact: feedback.exact, misplaced: feedback.misplaced })
    : undefined;

  return (
    <div
      className="grid shrink-0 gap-1.5 p-0.5"
      style={{ gridTemplateColumns: `repeat(${Math.ceil(columns / 2)}, 8px)` }}
      aria-label={label}
      role={label ? "img" : undefined}
      title={label}
    >
      {pins.map((kind, i) => (
        <span
          key={i}
          className={[
            "h-2 w-2 rounded-full",
            // Exact: black with a white ring so it shows on the black board.
            kind === "exact" && "bg-black ring-[1.5px] ring-white",
            kind === "misplaced" && "bg-white",
            kind === "empty" && "bg-hole",
          ]
            .filter(Boolean)
            .join(" ")}
        />
      ))}
    </div>
  );
}
