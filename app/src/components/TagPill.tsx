import { tagColor } from "../data/tags";

export default function TagPill({
  tag,
  active,
  onClick,
  size = "sm",
}: {
  tag: string;
  active?: boolean;
  onClick?: () => void;
  size?: "xs" | "sm";
}) {
  const padding =
    size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";
  const base = active
    ? "bg-moss-700 text-cream-50 border border-moss-700 shadow-soft ring-1 ring-moss-700/30"
    : tagColor(tag);
  const Cmp = onClick ? "button" : "span";
  return (
    <Cmp
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full font-medium tracking-tight ${padding} ${base} ${
        onClick ? "transition hover:opacity-90" : ""
      }`}
    >
      <span className={active ? "opacity-90" : "opacity-60"}>#</span>
      <span>{tag}</span>
      {active && (
        <span
          aria-hidden
          className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-cream-50/20 text-cream-50"
        >
          <svg
            width="8"
            height="8"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M2 2l8 8M10 2l-8 8" />
          </svg>
        </span>
      )}
    </Cmp>
  );
}
