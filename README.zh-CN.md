# ⚡ KuaiFetch (`kf`)

[English](./README.md) | 简体中文

> **装在网页里的“自动收发室”**——约 250 行源码、0 第三方依赖，完全替代原生 `fetch`。  
> 只需要记住两个字母 **`kf`**，就能帮你面前的电脑或手机，安全、极简地和远方服务器交换任何数据。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM](https://img.shields.io/badge/module-ESM-blue.svg)](#)

---

## 💡 抛开代码：它到底在真实世界里干什么？

互联网的本质其实特别简单：**两台隔着网线或 Wi-Fi 的电脑在互相传小纸条**。

当你打开一个网页时，网页文件（HTML / CSS）会被下载到**你的电脑或手机内存**里运行。它就像一张画好了精美边框的空白表格——本身没有活数据，所有会实时变化的数据，全存在**远方机房服务器的硬盘里**。

```mermaid
flowchart LR
    A["💻 你的电脑 / 手机<br/>网页界面 · 负责展示"]
    B(["⚡ kf<br/>自动收发室"])
    C[("🖥️ 远方服务器<br/>接口与数据库")]

    A -- "要数据 / 存数据" --> B
    B -- "超时熔断 · 弱网重试" --> C
    C -- "返回数据 / 回执" --> B
    B -- "自动拆箱 · 结构化报错" --> A
```

`kf` 每天就帮你干这两件事：

1. **伸手向服务器“要东西”（GET）**：拉取实时下载量、全服排行榜、评论列表、图片/PDF 文件，甚至一边收一边显示 AI 打字机回复。
2. **把新东西“塞进”服务器硬盘（POST）**：把访客留言、游戏分数、本地上传的头像写进远方数据库，刷新不丢、换手机也能看到。

---

## 🤔 浏览器自带 `fetch`，为什么要用 `kf` 完全替代它？

原生 `fetch` 就像毛坯房，直接裸用处处是坑：

* **手机进电梯 / 断网 / 服务器卡死**：原生 `fetch` 默认无限干等，网页永远转圈。  
  👉 **`kf` 自带秒表 + 弱网重试**：默认 10 秒自动掐断超时连接；传 `retry: 2` 还能在断网、`429`（支持按 `Retry-After` 等待）或 `5xx` 抽风时自动重发（默认仅重试幂等方法，防止 `POST` 重复提交）。
* **服务器崩了（500）或没登录（401）**：只要网线没断，原生 `fetch` 居然当成“成功”，不进 `catch`。  
  👉 **`kf` 自动开箱验货**：非 2xx 立刻抛出结构化的 `kf.Error`，状态码（`err.status`）、响应头（`err.headers`）和后端报错信息一个不丢，同时兼容 `{ error: { message } }` 等嵌套报错结构。
* **每次收发都要手动打包拆箱**：发 JSON 要写 `JSON.stringify` 和请求头，收数据又要写第二遍 `await res.json()`。  
  👉 **`kf` 全格式通吃**：普通对象自动转 JSON，传文件（`FormData` / `URLSearchParams` / 带类型 `Blob`）自动放行并避免被默认头覆盖；下载图片/PDF 用 `blob`，接 AI 流式输出用 `raw`，原生 `fetch` 能干的它全能干。

### 一眼看懂差别

**❌ 原生 `fetch`（每次提交数据都要写这一大段）：**
```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000);

const res = await fetch('https://jsonplaceholder.typicode.com/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: '你好', body: '存进服务器硬盘！' }),
  signal: controller.signal,
});

if (!res.ok) throw new Error('请求失败：' + res.status);
const result = await res.json();
```

**✅ 使用 `kf`（一行搞定，全自动兜底）：**
```js
import kf from './kuaifetch.js';

const result = await kf.post('https://jsonplaceholder.typicode.com/posts', {
  title: '你好',
  body: '存进服务器硬盘！',
});
```

---

## 🚀 30 秒直接跑起来

零构建、零依赖，只需要引入 **`kf`** 这一个名字，所有功能全挂在它身上。

### 方式一：纯 HTML 网页直接体验（复制即跑，连接真实公网服务器）

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>kf 快速体验</title>
</head>
<body>
  <button id="btn">向远方服务器要一条真实数据</button>
  <pre id="output">等待点击...</pre>

  <script type="module">
    // 生产环境建议把 @main 换成具体发布标签，例如 @1.0.1
    import kf from 'https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.min.js';

    document.getElementById('btn').onclick = async () => {
      const output = document.getElementById('output');
      output.textContent = '正在向远方服务器发请求...';

      try {
        // 最简用法：像原生 fetch 一样直接调 kf(url)
        const user = await kf('https://jsonplaceholder.typicode.com/users/1');
        output.textContent = JSON.stringify(user, null, 2);
      } catch (err) {
        output.textContent = `出错了（状态码 ${err.status}）：${err.message}`;
      }
    };
  </script>
</body>
</html>
```

### 方式二：放进本地项目或 Node.js（18+）里用

把 `kuaifetch.js`（或压缩版 `kuaifetch.min.js`，想要编辑器代码提示可顺手带上 `kuaifetch.d.ts`）放进项目目录即可：

```js
import kf from './kuaifetch.js';

const quote = await kf('https://api.github.com/zen');
console.log(quote);
```

---

## 📖 全场景抄作业（从日常拉数据到 AI 流式输出）

### 1. 要数据（GET）& 自动拼查询参数

```js
// 最简写法：直接调用 kf(url)
const user = await kf('https://jsonplaceholder.typicode.com/users/1');

// 自动拼成 ?page=1&limit=20（null / undefined 自动跳过）
const list = await kf('https://jsonplaceholder.typicode.com/posts', {
  params: { page: 1, limit: 20, keyword: null },
});
```

### 2. 存数据 / 删数据（POST / PUT / PATCH / DEL）

```js
// 提交对象，自动转 JSON 并加 Content-Type
const created = await kf.post('https://jsonplaceholder.typicode.com/posts', {
  title: '我的第一篇文章',
  body: '你好世界',
});

// 删除数据（提供 del 极简写法）
await kf.del('https://jsonplaceholder.typicode.com/posts/1');
```

### 3. 上传文件 & 下载二进制图片/PDF

```js
// 上传本地文件：FormData 自动原样放行，不会被强行改成 JSON
const form = new FormData();
form.append('avatar', fileInput.files[0]);
await kf.post('http://localhost:3000/api/upload', form);

// 下载真实图片或 PDF：传 responseType: 'blob'，二进制不乱码
const blob = await kf('https://httpbin.org/image/png', { responseType: 'blob' });
const imgUrl = URL.createObjectURL(blob);
```

### 4. AI 打字机流式输出 & 手动取消

```js
const ac = new AbortController();

// 传 responseType: 'raw' 直接拿原始流，边收边显示
const res = await kf('https://httpbin.org/stream/3', {
  responseType: 'raw',
  signal: ac.signal, // 随时可调用 ac.abort() 停止生成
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

### 5. 弱网自动重试 & 捕获结构化错误

```js
try {
  // 遇到断网、超时、429 或 5xx 自动重试 2 次；单次限时 3 秒
  // 默认仅对 GET/HEAD/OPTIONS/PUT/DELETE 自动重试，防止 POST 重复提交
  const data = await kf('https://httpbin.org/delay/5', {
    timeout: 3000,
    retry: 2,
  });
  console.log(data);
} catch (err) {
  if (err instanceof kf.Error) {
    console.log('原因:', err.message); // 例如 "Request timed out (3000ms)" 或 "Request aborted"
    console.log('状态码:', err.status); // 404 / 500；断网、超时或取消为 0
    console.log('后端原文:', err.data);
  }
}
```

### 6. 给整个网站配一个“专属收发室”（`kf.create`）

```js
import kf from './kuaifetch.js';

export const api = kf.create({
  baseURL: 'http://localhost:3000/api',
  timeout: 8000,
  retry: 1,
  // 每次出门前自动塞入登录凭证
  onRequest(config) {
    const token = localStorage.getItem('token');
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
  },
  // 任意接口出错统一处理
  onError(err) {
    if (err.status === 401) alert('登录已过期，请重新登录');
  },
});

// 子实例同样支持极简写法
const posts = await api('/posts');
await api.post('/posts', { title: '新动态' });
await api.del('/posts/1');
```

---

## 📚 `kf` 速查表

### 方法一览

| 写法 | 作用 |
| :--- | :--- |
| `kf(url, opts?)` | 像原生 `fetch` 一样直接发请求（默认 GET） |
| `kf.request(method, url, opts?)` | 底层通用请求方法，可显式指定 HTTP 方法 |
| `kf.get(url, opts?)` | 拉取数据 |
| `kf.post(url, body?, opts?)` | 提交数据 / 上传文件 |
| `kf.put(url, body?, opts?)` | 全量更新数据 |
| `kf.patch(url, body?, opts?)` | 局部更新数据 |
| `kf.del(url, opts?)` / `kf.delete(...)` | 删除数据 |
| `kf.head(url, opts?)` | 只拿响应头（默认 `responseType: 'raw'`，如查文件大小、分页总数） |
| `kf.create(defaults?)` | 创建独立的配置实例 |
| `kf.Error` | 结构化错误类，用于 `err instanceof kf.Error` |

### 单次请求配置项（兼容原生 `fetch` 的所有选项，如 `credentials`、`signal`、`cache`）

| 参数 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `params` | `undefined` | 自动拼到 URL 末尾的查询参数 |
| `timeout` | `10000` | 超时毫秒数，`0` 表示关闭超时 |
| `responseType` | `'auto'` | 可选 `'auto'` / `'json'` / `'text'` / `'blob'` / `'arrayBuffer'` / `'raw'` |
| `retry` | `0` | 断网、超时、429 或 5xx 时的自动重试次数 |
| `retryDelay` | `300` | 重试基础间隔毫秒数（逐次递增；服务端返回 `Retry-After` 时优先按头等待） |
| `retryMethods` | `['GET','HEAD','OPTIONS','PUT','DELETE']` | 允许自动重试的 HTTP 方法列表，需重试 `POST` 时可按需传入 |

### 实例默认配置（`kf.create(defaults)`）

除支持 `timeout`、`retry`、`retryDelay`、`retryMethods` 外，还可配置：

| 参数 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `baseURL` | `''` | 相对路径自动拼接的基础地址 |
| `headers` | `{}` | 每次请求默认附带的请求头 |
| `onRequest` | `undefined` | 发请求前执行的钩子 `(config, url) => config \| void`（支持异步） |
| `onError` | `undefined` | 请求最终失败时触发的全局错误钩子 `(error: KuaiError) => void` |

---

## 📁 仓库文件说明

真正运行的核心代码只需要 **`kuaifetch.js`**（或压缩版 **`kuaifetch.min.js`**），其余都是辅助配件：

| 文件 | 作用 |
| :--- | :--- |
| `kuaifetch.js` | **可读源码本体**（纯 ESM） |
| `kuaifetch.min.js` | **压缩版本体**（约 4 KB），适合网页/CDN 直接引入 |
| `kuaifetch.d.ts` | TypeScript 类型声明，提供完整编辑器代码提示 |
| `package.json` | 包元信息、打包与测试命令配置 |
| `test.mjs` | 本地离线质检（23 项测试，断网也能毫秒级跑完） |
| `test-live.mjs` | 真实公网服务器实测（8 项测试，直连 JSONPlaceholder / GitHub / HTTPBin） |
| `README.md` | 英文主文档 |
| `README.zh-CN.md` | 简体中文文档 |

---

## 🧪 运行测试与打包（无需 `npm install`）

确保电脑已安装 **Node.js 18+**，在根目录终端运行：

```bash
# 1. 本地离线全量质检（23 项，毫秒级跑完）
npm test

# 2. 真实公网服务器实测（8 项，会打印真实远方服务器返回的数据）
npm run test:live

# 3. 从 kuaifetch.js 重新生成压缩版 kuaifetch.min.js
npm run build
```

---

## ❓ 新手最常踩的 3 个坑

1. **双击本地 `index.html` 打开报错？**  
   浏览器安全机制禁止 `file://` 直接加载 `type="module"`。使用 IDE 内置浏览器预览，或在终端运行 `npx serve` 后打开 `http://localhost:...` 即可。
2. **请求别人网站报红字 `CORS policy`？**  
   这是浏览器的同源防盗门，不是 `kf` 的 Bug。用你自己的后端或 Cloudflare Worker 转发并加上 `Access-Control-Allow-Origin` 放行头即可。
3. **想在 HTML 按钮里直接写 `<button onclick="test()">`？**  
   在 `<script type="module">` 里顺手挂一句 `window.kf = kf;` 就能在全局直接调用。

---

## 📄 License

[MIT](./LICENSE) © TuKuai