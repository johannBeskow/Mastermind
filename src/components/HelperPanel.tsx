import { useState, type ReactNode } from "react";
import Peg from "./Peg";
import SidePanel from "./SidePanel";
import type { Async, HelperData } from "../hooks/useHelper";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useColorName, useFormat } from "../hooks/useFormat";
import { translateError } from "../i18n";
import type { Code, SolverResult } from "../lib/mastermind/types";

interface HelperPanelProps {
  data: HelperData;
  columns: number;
  showNumbers: boolean;
  open: boolean;
  onToggle: () => void;
  onUse: (code: Code) => void;
}

type Formatters = ReturnType<typeof useFormat>;

function attempts(t: TFunction, f: Formatters, n: number | null, approx = false): string {
  if (n === null) return "—";
  // Averages always read as plural ("≈ 1.5 guesses"), so force count > 1 for them.
  const text = t("helper.attempts", { count: approx ? 2 : n, n: f.num.format(n) });
  return approx ? t("helper.approx", { value: text }) : text;
}

type SectionId = "actual" | "proyectado" | "pista";
const HIDDEN_KEY = "mastermind:helper-hidden";

function loadHidden(): SectionId[] {
  try {
    const raw = JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as SectionId[]) : [];
  } catch {
    return [];
  }
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <path d="M3 3l18 18" />}
    </svg>
  );
}

function Section({
  title,
  aside,
  hidden,
  onToggle,
  children,
}: {
  title: string;
  aside?: ReactNode;
  hidden: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <section className="flex min-w-0 flex-col px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{title}</h3>
        <div className="ml-auto flex items-center gap-1.5">
          {!hidden && aside}
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={!hidden}
            aria-label={hidden ? t("helper.showSection", { name: title }) : t("helper.hideSection", { name: title })}
            title={hidden ? t("helper.show") : t("helper.hide")}
            className="rounded-md p-1 text-ink-soft transition hover:bg-hole hover:text-ink"
          >
            <EyeIcon open={!hidden} />
          </button>
        </div>
      </div>
      {hidden ? (
        <button
          type="button"
          onClick={onToggle}
          className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line py-6 text-xs text-ink-soft transition hover:border-ink-soft hover:text-ink"
        >
          {t("helper.hiddenPlaceholder")}
        </button>
      ) : (
        children
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="py-1" title={hint}>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="whitespace-nowrap text-sm font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-ink-soft">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      {text}
    </p>
  );
}

function Bar({ value, total }: { value: number; total: number }) {
  const pct = total > 0 ? Math.max(2, (value / total) * 100) : 0;
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-hole" aria-hidden="true">
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Pegs({ code, showNumbers }: { code: Code; showNumbers: boolean }) {
  const colorName = useColorName();
  return (
    <div className="flex gap-1.5">
      {code.map((c, i) => (
        <Peg key={i} color={c} size={22} showNumber={showNumbers} label={colorName(c)} />
      ))}
    </div>
  );
}

function summary(t: TFunction, f: Formatters, s: Async<SolverResult>): string {
  if (s.kind === "loading") return t("helper.calculating");
  if (s.kind === "error") return t("helper.error");
  if (s.kind !== "ready") return "";
  const n = s.result.candidatesRemaining;
  return t("helper.possible", { count: n, n: f.num.format(n) });
}

export default function HelperPanel({ data, columns, showNumbers, open, onToggle, onUse }: HelperPanelProps) {
  const { t } = useTranslation();
  const f = useFormat();
  const { suggestion, projection } = data;
  const [hidden, setHidden] = useState<SectionId[]>(loadHidden);
  if (suggestion.kind === "off") return null;

  const isHidden = (id: SectionId) => hidden.includes(id);
  const toggle = (id: SectionId) => {
    const next = isHidden(id) ? hidden.filter((h) => h !== id) : [...hidden, id];
    setHidden(next);
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(next));
    } catch {
      // Only a display preference; fine to lose.
    }
  };

  const current = suggestion.kind === "ready" ? suggestion.result : null;

  return (
    <SidePanel
      id="helper-body"
      title={t("helper.title")}
      side="right"
      width={560}
      open={open}
      onToggle={onToggle}
      extra={<span className="text-xs tabular-nums text-ink-soft">{summary(t, f, suggestion)}</span>}
    >
      <div
        className="grid grid-cols-1 divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0"
        aria-live="polite"
      >
          {/* Current position */}
          <Section title={t("helper.sections.current")} hidden={isHidden("actual")} onToggle={() => toggle("actual")}>
            {suggestion.kind === "loading" && <Loading text={t("helper.analyzingBoard")} />}
            {suggestion.kind === "error" && <p className="text-sm text-ink">{translateError(suggestion.message)}</p>}
            {current && (
              <>
                <dl>
                  <Stat
                    label={t("helper.possible")}
                    value={t("helper.ofTotal", { n: f.num.format(current.candidatesRemaining), total: f.num.format(current.totalCodes) })}
                  />
                  <Stat
                    label={t("helper.worstCase")}
                    value={attempts(t, f, current.worstCaseGuesses)}
                    hint={t("helper.worstCaseHint")}
                  />
                  <Stat
                    label={t("helper.expected")}
                    value={attempts(t, f, current.expectedGuesses, true)}
                    hint={t("helper.expectedHint")}
                  />
                </dl>
                <Bar value={current.candidatesRemaining} total={current.totalCodes} />
                <p className="mt-1 text-xs text-ink-soft">
                  {t("helper.discarded", {
                    pct: f.num1.format(((current.totalCodes - current.candidatesRemaining) / current.totalCodes) * 100),
                  })}
                </p>
              </>
            )}
          </Section>

          {/* The unsubmitted row, if complete */}
          <Section title={t("helper.sections.projected")} hidden={isHidden("proyectado")} onToggle={() => toggle("proyectado")}>
            {projection.kind === "off" && (
              <p className="text-sm text-ink-soft">
                {t("helper.projectPrompt", { n: columns })}
              </p>
            )}
            {projection.kind === "loading" && <Loading text={t("helper.projecting")} />}
            {projection.kind === "error" && <p className="text-sm text-ink">{translateError(projection.message)}</p>}
            {projection.kind === "ready" && (
              <>
                <div className="mb-1 flex flex-col gap-1">
                  <Pegs code={projection.result.guess} showNumbers={showNumbers} />
                  <span className="text-xs text-ink-soft">
                    {projection.result.isCandidate ? t("helper.canBeSecret") : t("helper.cannotBeSecret")}
                  </span>
                </div>
                {projection.result.useless ? (
                  <p className="rounded-lg border border-line px-3 py-2 text-sm text-ink">
                    {t("helper.useless")}
                  </p>
                ) : (
                  <>
                    <dl>
                      <Stat
                        label={t("helper.remainingWorst")}
                        value={t("helper.ofTotal", {
                          n: f.num.format(projection.result.worstRemaining),
                          total: f.num.format(projection.result.candidatesBefore),
                        })}
                      />
                      <Stat
                        label={t("helper.remainingAverage")}
                        value={t("helper.approx", { value: f.num1.format(projection.result.averageRemaining) })}
                      />
                      <Stat label={t("helper.responses")} value={f.num.format(projection.result.distinctResponses)} />
                      <Stat
                        label={t("helper.worstToFinish")}
                        value={attempts(t, f, projection.result.worstCaseGuesses)}
                        hint={t("helper.afterThis")}
                      />
                      <Stat
                        label={t("helper.expected")}
                        value={attempts(t, f, projection.result.expectedGuesses, true)}
                        hint={t("helper.afterThis")}
                      />
                    </dl>
                  </>
                )}
              </>
            )}
          </Section>

          {/* Suggested guess */}
          <Section
            title={t("helper.sections.hint")}
            hidden={isHidden("pista")}
            onToggle={() => toggle("pista")}
          >
            {suggestion.kind === "loading" && <Loading text={t("helper.searching")} />}
            {current && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Pegs code={current.guess} showNumbers={showNumbers} />
                  <button
                    type="button"
                    onClick={() => onUse(current.guess)}
                    className="rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink transition hover:bg-white/85"
                  >
                    {t("helper.use")}
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                  {current.candidatesRemaining === 1
                    ? t("helper.onlyOne")
                    : `${t("helper.leavesAtMost", { count: current.worstCase, n: f.num.format(current.worstCase) })} ${
                        current.isCandidate ? t("helper.hintCandidate") : t("helper.hintNotCandidate")
                      }`}
                </p>
                <p className="mt-2 text-[10px] text-ink-soft/70">
                  {t(`helper.methods.${current.method}`)} · {current.elapsedMs} ms
                </p>
              </>
            )}
          </Section>
      </div>
    </SidePanel>
  );
}
