// CDP diagnostic: capture the console/exception raised when the card crashes
// on expand, so the root cause is visible.
const CDP_PORT = process.env.CDP_PORT || "9222";

const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`)).json();
const page = targets.find((t) => t.type === "page" && t.url.startsWith("http://127.0.0.1:3080"));
if (!page) throw new Error("no GUI page target");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
});

let nextId = 1;
const pending = new Map();
const consoleLog = [];
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
    return;
  }
  if (msg.method === "Runtime.consoleAPICalled") {
    const args = (msg.params.args || []).map((a) => a.value ?? a.description ?? a.type);
    consoleLog.push({ type: msg.params.type, args });
  }
  if (msg.method === "Runtime.exceptionThrown") {
    consoleLog.push({ type: "exception", args: [msg.params.exceptionDetails.text + " " + (msg.params.exceptionDetails.exception?.description ?? "")] });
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

await send("Runtime.enable", {});
await sleep(5000);

console.log("open toggle click:", await evalJS(`(() => { const b = document.querySelector('.fe-toggle'); if (!b) return 'no toggle'; b.click(); return 'clicked'; })()`));
await sleep(1400);
console.log("expand click:", await evalJS(`(() => { const b = document.querySelector('[aria-label="完全展开"]'); if (!b) return 'no expand btn'; b.click(); return 'clicked'; })()`));
await sleep(1500);

console.log("card after expand:", await evalJS(`document.querySelector('.fe-card') === null ? 'NO-CARD' : document.querySelector('.fe-card').className`));
console.log("slot error:", await evalJS(`document.querySelector('[data-slot-error]') !== null`));

console.log("--- captured console/errors ---");
for (const entry of consoleLog) {
  console.log("[" + entry.type + "]", entry.args.join(" "));
}
if (consoleLog.length === 0) console.log("(none captured)");

ws.close();
