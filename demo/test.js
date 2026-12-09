const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const html = readFileSync(`${__dirname}/index.html`, "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script);

function page(url, saved = {}) {
  const elements = new Map();
  const requests = [];
  const values = new Map(Object.entries(saved));
  const node = () => ({
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
  });
  const document = {
    createElement: node,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, node());
      return elements.get(id);
    },
  };
  const context = {
    URL,
    URLSearchParams,
    location: new URL(url),
    document,
    sessionStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
    fetch: async (target, options) => {
      requests.push({ target, options });
      return { ok: true, status: 200, json: async () => ({}) };
    },
    btoa: (value) => Buffer.from(value).toString("base64"),
  };
  vm.createContext(context);
  vm.runInContext(
    `${script.replace(/\nconnect\(\);\s*$/, "")}\nglobalThis.testHooks = {
      call,
      savePassword: typeof savePassword === "function" ? savePassword : null,
    };`,
    context,
  );
  return { context, elements, requests, values };
}

test("a saved password is not sent to an API origin from the page URL", async () => {
  const { context, elements, requests, values } = page(
    "https://demo.example/?api=https%3A%2F%2Fattacker.example",
    { password: "saved-secret", "password-origin": "https://api.example" },
  );

  await context.testHooks.call("/api/health");

  assert.equal(elements.get("password").value, "");
  assert.equal(values.has("password"), false);
  assert.equal(requests[0].options.headers.Authorization, undefined);
});

test("changing the API origin clears its old password before saving the new one", async () => {
  const { context, elements, requests, values } = page(
    "https://demo.example/?api=https%3A%2F%2Fapi.example",
    { password: "old-secret", "password-origin": "https://api.example" },
  );
  const api = elements.get("api");

  api.value = "https://other.example";
  api.listeners.input?.();
  assert.equal(elements.get("password").value, "");
  assert.equal(values.has("password"), false);

  elements.get("password").value = "new-secret";
  context.testHooks.savePassword?.();
  assert.equal(values.get("password"), "new-secret");
  assert.equal(values.get("password-origin"), "https://other.example");
  await context.testHooks.call("/api/health");
  assert.match(requests[0].options.headers.Authorization, /^Basic /);
});