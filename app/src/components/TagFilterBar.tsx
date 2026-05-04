import TagPill from "./TagPill";

export default function TagFilterBar({
  tags,
  selected,
  onToggle,
  onClear,
}: {
  tags: string[];
  selected: string[];
  onToggle: (tag: string) => void;
  onClear: () => void;
}) {
  if (tags.length === 0 && selected.length === 0) return null;

  // Selected tags up front (in selection order), then the rest.
  const selectedSet = new Set(selected);
  const ordered = [
    ...selected.filter((t) => tags.includes(t) || true),
    ...tags.filter((t) => !selectedSet.has(t)),
  ];

  return (
    <div className="border-b border-cream-300/60 bg-cream-50">
      {selected.length > 0 && (
        <div className="flex items-center justify-between px-5 pt-2 text-[11px]">
          <span className="font-semibold uppercase tracking-wider text-moss-700">
            Filtering by {selected.length}{" "}
            {selected.length === 1 ? "tag" : "tags"}
          </span>
          <button
            onClick={onClear}
            className="font-semibold text-clay-600 hover:text-clay-700"
          >
            Clear
          </button>
        </div>
      )}
      <div className="flex items-center gap-2 overflow-x-auto px-5 py-2.5">
        <button
          onClick={onClear}
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold tracking-tight transition ${
            selected.length === 0
              ? "bg-ink-900 text-cream-50"
              : "bg-cream-100 text-ink-700 hover:bg-cream-200"
          }`}
        >
          All
        </button>
        {ordered.map((t) => (
          <div key={t} className="shrink-0">
            <TagPill
              tag={t}
              active={selectedSet.has(t)}
              onClick={() => onToggle(t)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
