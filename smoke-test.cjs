// Smoke test: load the client bundle in a VM with a stub module loader and
// stub platform modules, then assert the factory registers cleanly and the
// pure navigation helpers behave.
const fs = require("fs");
const vm = require("vm");

const code = fs.readFileSync("D:/Codes/dsh-file-explorer/lib/client.js", "utf8");
let captured = null;
const window = { __ModuleLoader__: { load: (h) => { captured = h; } } };
const sandbox = { window, console, Symbol };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

if (!captured) throw new Error("load() not called");
if (captured.id !== "dsh-file-explorer") throw new Error("bad id: " + captured.id);

const required = [];
const requireStub = (spec) => {
  required.push(spec);
  if (spec === "react") {
    return {
      createElement: () => null,
      Fragment: Symbol("fragment"),
      useState: () => [null, () => {}],
      useCallback: (f) => f,
      useEffect: () => {},
      useRef: (v) => ({ current: v }),
      useSyncExternalStore: () => "closed",
    };
  }
  if (spec === "react/jsx-runtime") return { jsx: () => null, jsxs: () => null };
  if (spec === "@deepseek-ai/dsh-client-ui-primitives") return new Proxy({}, { get: () => () => null });
  throw new Error("unexpected require: " + spec);
};

const mod = captured.factory(requireStub);
console.log("requires:", required.join(", "));
console.log("exports:", Object.keys(mod).join(", "));
console.log("inject:", mod.inject.join(", "));
console.log("apply is function:", typeof mod.apply === "function");

// --- pure helper checks ---
const HOME_WIN = "C:\\Users\\Bo";
const HOME_POSIX = "/home/bo";
const assert = (label, actual, expected) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log((ok ? "PASS" : "FAIL") + " " + label + (ok ? "" : "  got=" + JSON.stringify(actual) + " want=" + JSON.stringify(expected)));
  if (!ok) process.exitCode = 1;
};

assert("sep win", mod.separatorOf(HOME_WIN), "\\");
assert("sep posix", mod.separatorOf(HOME_POSIX), "/");
assert("crumbs win drive", mod.crumbsOf("D:\\Codes\\a\\b", HOME_WIN), [
  { name: "D:", path: "D:" },
  { name: "Codes", path: "D:\\Codes" },
  { name: "a", path: "D:\\Codes\\a" },
  { name: "b", path: "D:\\Codes\\a\\b" },
]);
assert("crumbs posix", mod.crumbsOf("/home/bo/x", HOME_POSIX), [
  { name: "/", path: "/" },
  { name: "home", path: "/home" },
  { name: "bo", path: "/home/bo" },
  { name: "x", path: "/home/bo/x" },
]);
assert("crumbs root posix", mod.crumbsOf("/", HOME_POSIX), [{ name: "/", path: "/" }]);
assert("parent win", mod.parentOf({ path: "D:\\Codes\\a", home: HOME_WIN }), "D:\\Codes");
assert("parent drive root", mod.parentOf({ path: "D:", home: HOME_WIN }), undefined);

console.log("done");
