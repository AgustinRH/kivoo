const PUBLIC_APP_URL = "https://kivoo.pro";

export function appUrl(): URL {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  try {
    return new URL(configured && configured.length > 0 ? configured : PUBLIC_APP_URL);
  } catch {
    return new URL(PUBLIC_APP_URL);
  }
}
