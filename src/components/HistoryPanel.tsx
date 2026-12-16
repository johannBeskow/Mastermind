import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import SidePanel from "./SidePanel";
import { useFormat } from "../hooks/useFormat";
import { type GameRecord, configKeyOf, formatTime, rankRecords } from "../lib/mastermind/history";
import type { GameSettings } from "../lib/mastermind/types";

interface HistoryPanelProps {
  records: GameRecord[];
  rules: Pick<GameSettings, "columns" | "colors" | "allowDuplicates" | "maxGuesses">;
  /** Most recently finished game, highlighted in the list. */
  lastId: string | null;
  open: boolean;
  onToggle: () => void;
  onClear: () => void;
}

type ConfigLike = Pick<GameRecord, "columns" | "colors" | "allowDuplicates" | "maxGuesses">;

function configText(t: TFunction, c: ConfigLike): string {
  const values = { columns: c.columns, colors: c.colors, guesses: c.maxGuesses };
  return c.allowDuplicates ? t("history.config", values) : t("history.configNoRepeats", values);
}

export default function HistoryPanel({ records, rules, lastId, open, onToggle, onClear }: HistoryPanelProps) {
  const { t } = useTranslation();
  const [scope, setScope] = useState<"config" | "all">("config");
  const key = configKeyOf(rules);
  const visible = rankRecords(scope === "all" ? records : records.filter((r) => configKeyOf(r) === key));
  const won = visible.filter((r) => r.won);
  const lost = visible.filter((r) => !r.won);

  const scopeToggle = (
    <div className="flex rounded-lg border border-line p-0.5 text-[11px]" role="radiogroup" aria-label={t("history.scopeLabel")}>
      {(
        [
          ["config", configText(t, rules)],
          ["all", t("history.all")],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={scope === value}
          onClick={() => setScope(value)}
          className={[
            "rounded-md px-2 py-0.5 transition",
            scope === value ? "bg-accent font-semibold text-accent-ink" : "text-ink-soft hover:text-ink",
          ].join(" ")}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <SidePanel
      id="history-body"
      title={t("history.title")}
      side="left"
      width={280}
      open={open}
      onToggle={onToggle}
      extra={scopeToggle}
    >
      {visible.length === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-ink-soft">
          {scope === "config" ? t("history.emptyConfig") : t("history.empty")}
        </p>
      ) : (
        <ol className="max-h-[calc(100dvh-14rem)] divide-y divide-line overflow-y-auto">
          {won.map((r, i) => (
            <Row key={r.id} record={r} position={i + 1} highlight={r.id === lastId} showConfig={scope === "all"} />
          ))}
          {lost.length > 0 && (
            <li className="bg-board-head px-4 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-soft">
              {t("history.unsolved")}
            </li>
          )}
          {lost.map((r) => (
            <Row key={r.id} record={r} position={null} highlight={r.id === lastId} showConfig={scope === "all"} />
          ))}
        </ol>
      )}

      {records.length > 0 && (
        <footer className="flex items-center justify-between border-t border-line px-4 py-2 text-[11px] text-ink-soft">
          <span>
            {t("history.summary", { won: t("history.won", { count: won.length }), lost: lost.length })}
          </span>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t("history.clearConfirm"))) onClear();
            }}
            className="rounded px-1.5 py-0.5 hover:bg-hole hover:text-ink"
          >
            {t("history.clear")}
          </button>
        </footer>
      )}
    </SidePanel>
  );
}

function Row({
  record,
  position,
  highlight,
  showConfig,
}: {
  record: GameRecord;
  position: number | null;
  highlight: boolean;
  showConfig: boolean;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <li
      className={[
        "flex items-center gap-3 px-4 py-2 text-sm",
        highlight ? "bg-row-active" : "",
        record.won ? "" : "text-ink-soft",
      ].join(" ")}
    >
      <span
        className={[
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
          position === 1 ? "bg-accent text-accent-ink" : "border border-line text-ink-soft",
        ].join(" ")}
      >
        {position ?? "✕"}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold tabular-nums text-ink">
          {t("history.attempts", { count: record.moves })}
        </p>
        <p className="truncate text-[11px] tabular-nums text-ink-soft">
          <span className="text-ink">{formatTime(record.timeMs, true)}</span>
          {typeof record.accuracy === "number" && (
            <span title={t("history.accuracy")}> · {record.accuracy}%</span>
          )}{" "}
          · {f.date.format(record.finishedAt)}
          {showConfig && ` · ${configText(t, record)}`}
        </p>
      </div>
      {record.helperUsed && (
        <span
          className="shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-soft"
          title={t("history.assistedTitle")}
        >
          {t("history.assisted")}
        </span>
      )}
    </li>
  );
}
