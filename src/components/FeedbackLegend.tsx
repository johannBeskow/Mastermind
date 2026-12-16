import { useTranslation } from "react-i18next";

/** Small key that explains the response pins, always visible for new players. */
export default function FeedbackLegend({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const items = [
    { pin: "bg-black ring-[1.5px] ring-white", label: t("legend.exact") },
    { pin: "bg-white", label: t("legend.misplaced") },
    { pin: "border border-line bg-hole", label: t("legend.none") },
  ];

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-ink-soft" aria-label={t("legend.title")}>
        {items.map((item) => (
          <span key={item.label} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${item.pin}`} />
            {item.label}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="text-[11px] leading-tight text-ink-soft" aria-label={t("legend.title")}>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2">
            <span className={`h-2 w-2 shrink-0 rounded-full ${item.pin}`} />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
