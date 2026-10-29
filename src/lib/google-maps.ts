const PLACE_ID = /\b(ChIJ[A-Za-z0-9_-]{8,})\b/;

function googleHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host === "google.com" || host.endsWith(".google.com") || host === "goo.gl" || host.endsWith(".goo.gl") || host === "g.page" || host.endsWith(".g.page");
}

/** Enlace https de una ficha de Google Maps. Vacío o inválido devuelve null. */
export function normalizeGoogleMapsUrl(value: string | null | undefined): string | null {
  const raw = value?.trim() ?? "";
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!googleHost(url.hostname)) return null;
  url.protocol = "https:";
  return url.toString();
}

/** Si el enlace trae un Place ID, abre directamente el formulario de Google. */
export function googleWriteReviewUrl(mapsUrl: string): string {
  const placeId = mapsUrl.match(/[?&](?:query_place_id|place_id)=([^&#]+)/)?.[1] ?? mapsUrl.match(PLACE_ID)?.[1];
  if (!placeId) return mapsUrl;
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(decodeURIComponent(placeId))}`;
}
