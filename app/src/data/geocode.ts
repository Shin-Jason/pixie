// Thin wrapper over OpenStreetMap's free Nominatim geocoder.
//
// Usage policy we respect: call only on explicit user action (never per
// keystroke / on a tight loop), ≤1 req/sec. The browser sends a Referer
// that identifies the app. Good enough for a class project; for production
// you'd switch to a keyed provider.

export type GeoResult = {
  lat: number;
  lng: number;
  label: string;
};

export async function geocode(query: string): Promise<GeoResult[]> {
  const url =
    "https://nominatim.openstreetmap.org/search?format=json&limit=5&q=" +
    encodeURIComponent(query);
  const res = await fetch(url, { headers: { "Accept-Language": "en" } });
  if (!res.ok) throw new Error(`geocode failed: ${res.status}`);
  const data = (await res.json()) as Array<{
    lat: string;
    lon: string;
    display_name: string;
  }>;
  return data.map((d) => ({
    lat: parseFloat(d.lat),
    lng: parseFloat(d.lon),
    label: d.display_name,
  }));
}
