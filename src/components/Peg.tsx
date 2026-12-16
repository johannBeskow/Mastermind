import { PEG_COLORS } from "../lib/mastermind/palette";

interface PegProps {
  color: number | null;
  size: number;
  showNumber?: boolean;
  selected?: boolean;
  hidden?: boolean;
  onClick?: () => void;
  label?: string;
}

/** A peg, or an empty hole when `color` is null. */
export default function Peg({ color, size, showNumber, selected, hidden, onClick, label }: PegProps) {
  const peg = color !== null ? PEG_COLORS[color] : undefined;
  const style = {
    width: size,
    height: size,
    // A hidden secret peg must not leak its color, not even through the text color.
    backgroundColor: hidden ? undefined : peg?.hex,
    color: hidden ? undefined : peg?.ink,
    fontSize: Math.round(size * 0.42),
  };

  const className = [
    "relative flex shrink-0 items-center justify-center rounded-full font-bold transition-transform duration-150",
    peg && !hidden ? "shadow-[inset_0_-3px_0_rgba(0,0,0,0.18)]" : "border border-line bg-hole",
    hidden ? "text-ink-soft" : "",
    selected ? "ring-2 ring-ink ring-offset-2 ring-offset-row-active" : "",
    onClick ? "cursor-pointer hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent" : "",
  ].join(" ");

  const content = hidden ? "?" : peg && showNumber ? color! + 1 : null;

  if (onClick) {
    return (
      <button type="button" className={className} style={style} onClick={onClick} aria-label={label}>
        {content}
      </button>
    );
  }

  return (
    <span className={className} style={style} aria-label={label} role={label ? "img" : undefined}>
      {content}
    </span>
  );
}
