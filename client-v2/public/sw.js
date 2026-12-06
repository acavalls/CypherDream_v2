// Self-hosted download Service Worker for S-05 (FR-015, research §4).
// Adapted from native-file-system-adapter's example so the browser can
// stream the decrypted dataset to disk without an external man-in-the-
// middle worker. It is registered from src/lib/service-worker.ts with
// scope "/"; production builds must be served over HTTPS.

const WRITE = 0;
const PULL = 0;
const ERROR = 1;
const ABORT = 1;
const CLOSE = 2;

class MessagePortSource {
  constructor(port) {
    this.port = port;
    this.port.onmessage = (event) => this.onMessage(event.data);
  }

  start(controller) {
    this.controller = controller;
  }

  pull() {
    this.port.postMessage({ type: PULL });
  }

  cancel(reason) {
    // Firefox can notify a cancel event, Chromium cannot.
    this.port.postMessage({ type: ERROR, reason: reason.message });
    this.port.close();
  }

  onMessage(message) {
    if (message.type === WRITE) {
      this.controller.enqueue(message.chunk);
    }
    if (message.type === ABORT) {
      this.controller.error(message.reason);
      this.port.close();
    }
    if (message.type === CLOSE) {
      this.controller.close();
      this.port.close();
    }
  }
}

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

const downloads = new Map();

// One entry per download; the data flows through the transferred channel.
globalThis.addEventListener("message", (event) => {
  const data = event.data;
  if (data.url && data.readablePort) {
    data.rs = new ReadableStream(
      new MessagePortSource(data.readablePort),
      new CountQueuingStrategy({ highWaterMark: 4 })
    );
    downloads.set(data.url, data);
  }
});

globalThis.addEventListener("fetch", (event) => {
  const url = event.request.url;
  const data = downloads.get(url);
  if (!data) return null;
  downloads.delete(url);
  event.respondWith(
    new Response(data.rs, {
      headers: data.headers,
    })
  );
});
