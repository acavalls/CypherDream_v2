// Registers the self-hosted streaming Service Worker (S-05, FR-015).
// The worker lives in public/sw.js so Vite serves it at the site root and
// it can claim scope "/". Registration is best-effort: without it the
// download still works but falls back to an in-memory blob, which the UI
// warns about.
export async function registerDownloadServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof navigator === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch (error) {
    console.warn("Could not register the download service worker.", error);
    return null;
  }
}
