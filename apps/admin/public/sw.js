/**
 * The admin screen's service worker.
 *
 * It exists so the screen can be installed to a home screen. It is deliberately *not* an offline cache. Everything this screen
 * shows is somebody's private writing, and Cache Storage is readable by
 * anything that can open the browser profile; so no ticket, no API response
 * and no page is ever stored here. When the network is gone, the screen says
 * so and nothing else.
 *
 * Plain JavaScript, served from `public/`, so there is no build step between
 * what is read here and what runs.
 */

self.addEventListener("install", () => {
  // Take over on the next navigation rather than waiting for every tab to
  // close: the client asks for this with `skipWaiting` below once the person
  // has chosen to reload, and a first install has nothing to wait for.
});

self.addEventListener("activate", (event) => {
  // Nothing cached, nothing to clean up.
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

/**
 * Network only. The one thing added is an answer for a navigation that could
 * not reach the server, so an installed app that is offline shows a sentence
 * instead of the platform's blank error page. Non-navigation requests are
 * left to the browser entirely.
 */
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE_PAGE, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        }),
    ),
  );
});

const OFFLINE_PAGE = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Admin</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.6 ui-sans-serif,system-ui,sans-serif;color:#2c2f38;background:#fcfcfd}main{max-width:26rem;padding:2rem;text-align:center}h1{font-size:1rem;font-weight:500;margin:0 0 .5rem}p{margin:0;color:#6b7080}button{margin-top:1.25rem;padding:.5rem 1rem;border:1px solid #e3e4e8;border-radius:.375rem;background:#fff;color:inherit;font:inherit}</style>
</head><body><main><h1>オフラインです</h1><p>管理画面はネットワーク接続が必要です。問い合わせや通報の内容はこの端末に保存されません。</p><button type="button" onclick="location.reload()">再読み込み</button></main></body></html>`;
