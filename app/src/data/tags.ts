export const DEFAULT_TAGS = [
  "restaurant",
  "cafe",
  "bar",
  "store",
  "hike",
  "view",
  "park",
  "beach",
  "museum",
  "event",
  "free",
  "hidden gem",
] as const;

export function normalizeTag(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/^#/, "")
    .replace(/\s+/g, " ")
    .slice(0, 24);
}

const COLORS = [
  "bg-moss-50 text-moss-700 border border-moss-100",
  "bg-clay-50 text-clay-700 border border-clay-100",
  "bg-cream-100 text-ink-700 border border-cream-300",
  "bg-sand-200 text-ink-800 border border-sand-300",
  "bg-moss-100 text-moss-700 border border-moss-200",
  "bg-clay-100 text-clay-700 border border-clay-300/50",
];

export function tagColor(tag: string): string {
  let h = 0;
  for (let i = 0; i < tag.length; i++) {
    h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  }
  return COLORS[h % COLORS.length];
}
