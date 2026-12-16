import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatTime } from "../lib/mastermind/history";

interface TimerProps {
  startedAt: number | null;
  endedAt: number | null;
}

/** Starts on the first peg placed and stops when the game ends. */
export default function Timer({ startedAt, endedAt }: TimerProps) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  const running = startedAt !== null && endedAt === null;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const elapsed = startedAt === null ? 0 : (endedAt ?? now) - startedAt;

  return (
    <span
      className={[
        "rounded-md border border-line px-2 py-0.5 font-mono text-sm tabular-nums",
        running ? "text-ink" : "text-ink-soft",
      ].join(" ")}
      aria-label={t("board.timer", { time: formatTime(elapsed) })}
      role="timer"
    >
      {formatTime(elapsed)}
    </span>
  );
}
