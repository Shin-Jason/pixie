import { useMemo, useState } from "react";
import TagPill from "./TagPill";
import { useStore } from "../data/store";
import { normalizeTag } from "../data/tags";

export default function TagPicker({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (tags: string[]) => void;
}) {
  const { allTags, addCustomTag } = useStore();
  const [draft, setDraft] = useState("");

  const suggestions = useMemo(() => {
    const draftNorm = normalizeTag(draft);
    return allTags
      .filter((t) => !selected.includes(t))
      .filter((t) => (draftNorm ? t.includes(draftNorm) : true))
      .slice(0, 16);
  }, [allTags, selected, draft]);

  const toggle = (tag: string) => {
    onChange(
      selected.includes(tag)
        ? selected.filter((t) => t !== tag)
        : [...selected, tag],
    );
  };

  const submitDraft = () => {
    const tag = addCustomTag(draft);
    if (tag && !selected.includes(tag)) {
      onChange([...selected, tag]);
    }
    setDraft("");
  };

  const draftNorm = normalizeTag(draft);
  const showCreate =
    draftNorm.length > 0 &&
    !allTags.includes(draftNorm) &&
    !selected.includes(draftNorm);

  return (
    <div className="rounded-2xl border border-cream-300 bg-white p-3 shadow-soft">
      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-500">
        Tags
      </div>

      {selected.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {selected.map((t) => (
            <button
              key={t}
              onClick={() => toggle(t)}
              className="inline-flex items-center gap-1 rounded-full bg-moss-700 px-2.5 py-1 text-xs font-medium text-cream-50"
            >
              <span className="opacity-60">#</span>
              {t}
              <span className="text-cream-50/70">×</span>
            </button>
          ))}
        </div>
      )}

      <div className="mb-2 flex items-center gap-2 rounded-full border border-cream-300 bg-cream-50 px-3 py-1.5 focus-within:border-moss-400">
        <span className="text-ink-400">#</span>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitDraft();
            }
          }}
          placeholder="Search or add a tag"
          className="flex-1 bg-transparent text-sm placeholder-ink-400 focus:outline-none"
        />
        {showCreate && (
          <button
            onClick={submitDraft}
            className="text-xs font-semibold text-clay-600 hover:text-clay-700"
          >
            + Add
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((t) => (
          <TagPill key={t} tag={t} onClick={() => toggle(t)} size="xs" />
        ))}
        {suggestions.length === 0 && !showCreate && (
          <p className="text-xs text-ink-400">No matching tags</p>
        )}
      </div>
    </div>
  );
}
