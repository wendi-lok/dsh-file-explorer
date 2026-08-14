// CDP-driven verification of the file-explorer card in the real GUI.
// Launches against an Edge headless instance exposing --remote-debugging-port.
// Uses Node's native fetch + WebSocket (Node >= 22).
const CDP_PORT = process.env.CDP_PORT || "9222";
const APP_URL = "http://127.0.0.1:3080/";

const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((t) => t.type === "page" && t.url.startsWith("http://127.0.0.1:3080"));
if (!page) throw new Error("no GUI page target found; targets: " + JSON.stringify(targets.map((t) => t.type + " " + t.url)));

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let nextId = 1;
const pending = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
};
function send(method, params) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evalJS(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error("eval failed: " + JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cardState = `(() => {
  const c = document.querySelector('.fe-card');
  if (!c) return 'NO-CARD';
  const r = c.getBoundingClientRect();
  const bar = document.querySelector('.fe-bar');
  return {
    cls: c.className,
    rect: { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) },
    barVisible: bar ? (() => { const br = bar.getBoundingClientRect(); return br.top >= 0 && br.bottom <= window.innerHeight && br.width > 0; })() : false,
    viewport: { w: window.innerWidth, h: window.innerHeight }
  };
})()`;

// Wait for the app to boot.
await sleep(5000);
console.log("boot ok (root mounted):", await evalJS(`Boolean(document.querySelector('[data-shell-overlay]'))`));

console.log("before open:", await evalJS(cardState));

await evalJS(`document.querySelector('.fe-toggle').click()`);
await sleep(1400);
console.log("after open:", await evalJS(cardState));

// sidebar col vs card width
console.log("width match:", await evalJS(`(() => {
  const layer = document.querySelector('[data-shell-overlay]');
  const col = layer && layer.parentElement ? layer.parentElement.children[0] : null;
  const card = document.querySelector('.fe-card');
  if (!col || !card) return 'n/a';
  return { colW: Math.round(col.getBoundingClientRect().width), cardW: Math.round(card.getBoundingClientRect().width) };
})()`));

await evalJS(`document.querySelector('[aria-label="完全展开"]').click()`);
await sleep(1400);
console.log("after expand:", await evalJS(cardState));
console.log("slot error:", await evalJS(`document.querySelector('[data-slot-error]') !== null`));
console.log("body len:", await evalJS(`document.body.innerHTML.length`));

// Try to restore.
await evalJS(`document.querySelector('[aria-label="收起"]').click()`);
await sleep(1400);
console.log("after restore:", await evalJS(cardState));

// Screenshot the final state.
const shot = await send("Page.captureScreenshot", { format: "png" });
const { writeFileSync } = await import("node:fs");
writeFileSync(process.env.SHOT_PATH || "D:/Codes/dsh-file-explorer/verify-full.png", Buffer.from(shot.data, "base64"));
console.log("screenshot saved");

ws.close();
