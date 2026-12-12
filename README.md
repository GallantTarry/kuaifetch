# ⚡ KuaiFetch (`kf`)

English | [简体中文](./README.zh-CN.md)

> **An automatic "mailroom" built for the web** — ~250 lines of source code, zero dependencies, a drop-in upgrade over native `fetch`.  
> Remember just two letters — **`kf`** — to exchange data safely and cleanly between browsers/Node.js and remote servers.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM](https://img.shields.io/badge/module-ESM-blue.svg)](#)

---

## 💡 Beyond the Code: What Does It Actually Do?

At its core, the web is simple: **two computers connected over a network passing notes back and forth**.

When you open a web page, its HTML and CSS are downloaded into **your browser's memory**. It is a beautifully styled blank template—all live, dynamic data lives on **remote servers**.

```mermaid
flowchart LR
    A["💻 Your PC / Phone<br/>Web UI & Presentation"]
    B(["⚡ kf<br/>Automatic Mailroom"])
    C[("🖥️ Remote Server<br/>API & Database")]

    A -- "Fetch / Save" --> B
    B -- "Timeout & Smart Retry" --> C
    C -- "Data / Receipt" --> B
    B -- "Auto-Parse & KuaiError" --> A
```

`kf` handles both directions effortlessly:

1. **Pull data from a server (`GET`)**: fetch live stats, leaderboards, comments, images/PDFs, or stream AI responses token by token.
2. **Push data to a server (`POST` / `PUT` / `PATCH` / `DELETE`)**: submit forms, save scores, or upload files straight to your backend.

---

## 🤔 Why Replace Native `fetch` with `kf`?

Native `fetch` works, but using it raw comes with sharp edges:

* **Flaky networks or hung servers**: native `fetch` has no default timeout and can hang indefinitely.  
  👉 **`kf` includes a built-in timeout + smart retry**: aborts after 10 seconds by default; pass `retry: 2` to automatically retry on network failures, timeouts, `429` (honoring `Retry-After`), or `5xx` responses (only idempotent methods retry by default to prevent duplicate `POST` submissions).
* **HTTP 401 / 500 errors don't reject**: as long as the server replies, native `fetch` treats `500 Internal Server Error` as "success".  
  👉 **`kf` throws structured `kf.Error` instances**: any non-2xx response rejects immediately with `err.status`, `err.headers`, `err.data`, `err.url`, and `err.cause`—including nested API error formats like `{ error: { message } }`.
* **Repetitive boilerplate on every call**: manually calling `JSON.stringify`, setting `Content-Type`, and awaiting `res.json()` twice.  
  👉 **`kf` handles every payload type automatically**: plain objects/arrays serialize to JSON; `FormData`, `URLSearchParams`, and typed `Blob` pass through untouched without header collisions; binary downloads use `blob` / `arrayBuffer`; streaming uses `raw`.

### At a Glance

**❌ Native `fetch`:**
```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000);

const res = await fetch('https://jsonplaceholder.typicode.com/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Hello', body: 'Saved to remote server!' }),
  signal: controller.signal,
});

if (!res.ok) throw new Error('Request failed: ' + res.status);
const result = await res.json();
```

**✅ With `kf`:**
```js
import kf from './kuaifetch.js';

const result = await kf.post('https://jsonplaceholder.typicode.com/posts', {
  title: 'Hello',
  body: 'Saved to remote server!',
});
```

---

## 🚀 Quick Start (30 Seconds)

Zero build step, zero dependencies. Just import **`kf`**—everything hangs right off it.

### Option 1: Drop directly into HTML via CDN

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>kf Quick Start</title>
</head>
<body>
  <button id="btn">Fetch live data from a remote server</button>
  <pre id="output">Click the button...</pre>

  <script type="module">
    // In production, pin a release tag instead of @main, e.g. @1.0.1
    import kf from 'https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.min.js';

    document.getElementById('btn').onclick = async () => {
      const output = document.getElementById('output');
      output.textContent = 'Requesting...';

      try {
        // Call kf(url) directly just like native fetch
        const user = await kf('https://jsonplaceholder.typicode.com/users/1');
        output.textContent = JSON.stringify(user, null, 2);
      } catch (err) {
        output.textContent = `Error (status ${err.status}): ${err.message}`;
      }
    };
  </script>
</body>
</html>
```

### Option 2: Local Project or Node.js (18+)

Copy `kuaifetch.js` (or `kuaifetch.min.js`, plus `kuaifetch.d.ts` for IDE autocomplete) into your project:

```js
import kf from './kuaifetch.js';

const quote = await kf('https://api.github.com/zen');
console.log(quote);
```

---

## 📖 Recipes for Every Scenario

### 1. GET Requests & Automatic Query Params

```js
// Shorthand: call kf(url) directly
const user = await kf('https://jsonplaceholder.typicode.com/users/1');

// Automatically builds ?page=1&limit=20 (skips null and undefined)
const list = await kf('https://jsonplaceholder.typicode.com/posts', {
  params: { page: 1, limit: 20, keyword: null },
});
```

### 2. Create / Update / Delete Data (`POST` / `PUT` / `PATCH` / `DEL`)

```js
// Plain objects are auto-serialized to JSON with Content-Type: application/json
const created = await kf.post('https://jsonplaceholder.typicode.com/posts', {
  title: 'My First Post',
  body: 'Hello world',
});

// Delete a resource (`del` is a shorthand alias for `delete`)
await kf.del('https://jsonplaceholder.typicode.com/posts/1');
```

### 3. File Uploads & Binary Downloads

```js
// Upload files: FormData passes through untouched (default Content-Type is cleared automatically)
const form = new FormData();
form.append('avatar', fileInput.files[0]);
await kf.post('http://localhost:3000/api/upload', form);

// Download images or PDFs without corruption
const blob = await kf('https://httpbin.org/image/png', { responseType: 'blob' });
const imgUrl = URL.createObjectURL(blob);
```

### 4. AI Streaming Output & Manual Cancellation

```js
const ac = new AbortController();

// Pass responseType: 'raw' to get the native Response stream
const res = await kf('https://httpbin.org/stream/3', {
  responseType: 'raw',
  signal: ac.signal, // Call ac.abort() anytime to cancel
});

const reader = res.body.getReader();
const decoder = new TextDecoder();
while (true) {
  const { done, value } = await reader.read();
  if (done) break;
  console.log(decoder.decode(value, { stream: true }));
}
const tail = decoder.decode();
if (tail) console.log(tail);
```

### 5. Automatic Retries & Structured Error Handling

```js
try {
  // Retries up to 2 times on network errors, timeouts, 429, or 5xx
  // Defaults to idempotent methods (GET/HEAD/OPTIONS/PUT/DELETE) to avoid duplicate POSTs
  const data = await kf('https://httpbin.org/delay/5', {
    timeout: 3000,
    retry: 2,
  });
  console.log(data);
} catch (err) {
  if (err instanceof kf.Error) {
    console.log('Message:', err.message); // e.g. "Request timed out (3000ms)" or "Request aborted"
    console.log('Status:', err.status);   // HTTP status, or 0 for network/timeout/abort
    console.log('Payload:', err.data);
  }
}
```

### 6. Dedicated API Client Instance (`kf.create`)

```js
import kf from './kuaifetch.js';

export const api = kf.create({
  baseURL: 'http://localhost:3000/api',
  timeout: 8000,
  retry: 1,
  // Inject auth headers before every request
  onRequest(config) {
    const token = localStorage.getItem('token');
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  },
  // Global error handler
  onError(err) {
    if (err.status === 401) alert('Session expired, please log in again');
  },
});

const posts = await api('/posts');
await api.post('/posts', { title: 'New Update' });
await api.del('/posts/1');
```

---

## 📚 API Reference

### Methods

| Method | Description |
| :--- | :--- |
| `kf(url, opts?)` | Call directly like native `fetch` (defaults to `GET`) |
| `kf.request(method, url, opts?)` | Low-level generic request method with explicit HTTP method |
| `kf.get(url, opts?)` | Send a `GET` request |
| `kf.post(url, body?, opts?)` | Send a `POST` request (JSON or `FormData`) |
| `kf.put(url, body?, opts?)` | Send a `PUT` request |
| `kf.patch(url, body?, opts?)` | Send a `PATCH` request |
| `kf.del(url, opts?)` / `kf.delete(...)` | Send a `DELETE` request |
| `kf.head(url, opts?)` | Send a `HEAD` request (defaults to `responseType: 'raw'` to inspect headers) |
| `kf.create(defaults?)` | Create an isolated client instance |
| `kf.Error` | Structured `KuaiError` class for `err instanceof kf.Error` |

### Per-Request Options (also supports all native `fetch` options such as `credentials`, `signal`, `cache`)

| Option | Default | Description |
| :--- | :--- | :--- |
| `params` | `undefined` | Query parameters appended to the URL |
| `timeout` | `10000` | Timeout in milliseconds (`0` disables timeout) |
| `responseType` | `'auto'` | `'auto'` \| `'json'` \| `'text'` \| `'blob'` \| `'arrayBuffer'` \| `'raw'` |
| `retry` | `0` | Retry attempts on network errors, timeouts, `429`, or `5xx` |
| `retryDelay` | `300` | Base retry delay in milliseconds (scales linearly unless `Retry-After` is set) |
| `retryMethods` | `['GET','HEAD','OPTIONS','PUT','DELETE']` | Allowed HTTP methods for automatic retry |

### Instance Defaults (`kf.create(defaults)`)

In addition to `timeout`, `retry`, `retryDelay`, and `retryMethods`, `kf.create()` accepts:

| Option | Default | Description |
| :--- | :--- | :--- |
| `baseURL` | `''` | Base URL prepended to relative paths |
| `headers` | `{}` | Default headers merged into every request |
| `onRequest` | `undefined` | Async hook `(config, url) => config \| void` executed before sending |
| `onError` | `undefined` | Global error hook `(error: KuaiError) => void` executed on final failure |

---

## 📁 Repository Structure

Only **`kuaifetch.js`** (or **`kuaifetch.min.js`**) is needed at runtime—everything else is tooling, types, and tests:

| File | Purpose |
| :--- | :--- |
| `kuaifetch.js` | Readable ESM source file |
| `kuaifetch.min.js` | Minified ESM bundle (~4 KB) for browser/CDN usage |
| `kuaifetch.d.ts` | TypeScript definitions for full IDE autocomplete |
| `package.json` | Package metadata and test/build scripts |
| `test.mjs` | Local offline test suite (23 tests, runs in milliseconds) |
| `test-live.mjs` | Live integration tests against JSONPlaceholder, GitHub & HTTPBin (8 tests) |
| `README.md` | English documentation |
| `README.zh-CN.md` | Simplified Chinese documentation |

---

## 🧪 Running Tests & Building (No `npm install` Needed)

Requires **Node.js 18+**:

```bash
# 1. Run local offline tests (23 tests)
npm test

# 2. Run live public server integration tests (8 tests)
npm run test:live

# 3. Rebuild kuaifetch.min.js from kuaifetch.js
npm run build
```

---

## ❓ 3 Common Pitfalls

1. **Opening `index.html` via double-click (`file://`) fails?**  
   Browsers block ES modules (`type="module"`) over `file://`. Serve the folder over HTTP using your IDE preview or `npx serve`.
2. **Seeing a red `CORS policy` error when calling third-party sites?**  
   That is the browser's Same-Origin Policy, not a `kf` bug. Proxy the request through your own backend or a Cloudflare Worker with `Access-Control-Allow-Origin` headers.
3. **Want to call `kf` from inline HTML handlers like `<button onclick="test()">`?**  
   Expose it globally inside your `<script type="module">` block with `window.kf = kf;`.

---

## 📄 License

[MIT](./LICENSE) © TuKuai