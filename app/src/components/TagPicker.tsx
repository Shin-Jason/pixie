import TagPill from "./TagPill";
import { useStore } from "../data/store";

export default function TagPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (tags: string[]) => void;
}) {
  const { allTags } = useStore();

  const toggle = (tag: string) => {
    onChange(
      selected.includes(tag)
        ? selected.filter((t) => t !== tag)
        : [...selected, tag]
    );
  };

  return (
    <div className="rounded-2xl border border-cream-300 bg-white p-3 shadow-soft">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
        Tags
      </div>
      <div className="flex flex-wrap gap-1.5">
        {allTags.map((t) => (
          <TagPill
            key={t}
            tag={t}
            size="xs"
            active={selected.includes(t)}
            onClick={() => toggle(t)}
          />
        ))}
      </div>
    </div>
  );
}
