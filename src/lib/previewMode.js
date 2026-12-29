/** Dev preview uses mock data and must never write to the live Firebase project. */
export function isPreviewSession() {
  try {
    return Boolean(import.meta.env?.DEV && new URLSearchParams(location.search).has('preview'));
  } catch {
    return false;
  }
}
