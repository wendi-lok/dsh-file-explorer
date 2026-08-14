// CDP: simulate dragging the sidebar resize handle and check the card follows.
const CDP_PORT = process.env.CDP_PORT || "9222";
const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((t) => t.type === "page" && t.url.startsWith("http://127.0.0.1:3080"));
if (!page) throw new Error("no GUI page target");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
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
  if (result.exceptionDetails) throw new Error("eval failed: " + (result.exceptionDetails.exception?.description ?? result.exceptionDetails.text));
  return result.result.value;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await sleep(4000);
await evalJS(`document.querySelector('.fe-toggle').click()`);
await sleep(1200);

const widths = () => evalJS(`(() => {
  const layer = document.querySelector('[data-shell-overlay]');
  const col = layer.parentElement.children[0];
  const card = document.querySelector('.fe-card');
  const handle = document.querySelector('[data-side="sidebar"]');
  return {
    colW: Math.round(col.getBoundingClientRect().width),
    cardW: Math.round(card.getBoundingClientRect().width),
    handleLeft: handle ? Math.round(handle.getBoundingClientRect().left) : null,
    handleTop: handle ? Math.round(handle.getBoundingClientRect().top + handle.getBoundingClientRect().height / 2) : null
  };
})()`);

const before = await widths();
console.log("before drag:", JSON.stringify(before));

// Drag the sidebar handle right by 80px.
const y = before.handleTop;
const x0 = before.handleLeft;
await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0, y, button: "none" });
await send("Input.dispatchMouseEvent", { type: "mousePressed", x: x0, y, button: "left", clickCount: 1 });
for (let step = 1; step <= 8; step++) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: x0 + step * 10, y, button: "left" });
  await sleep(40);
}
await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: x0 + 80, y, button: "left", clickCount: 1 });
await sleep(600);

const after = await widths();
console.log("after drag:", JSON.stringify(after));
console.log("card follows col:", after.colW === after.cardW);

ws.close();
