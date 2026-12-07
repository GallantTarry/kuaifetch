# ⚡ KuaiFetch

> 一个约 **65 行、零依赖、开箱即用** 的现代 `fetch` 轻量级封装库。  
> 帮你把繁琐的网络请求代码压缩成一行，同时填平原生 `fetch` 的所有常见坑。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM](https://img.shields.io/badge/module-ESM-blue.svg)](#)

---

## 🤔 小白也能秒懂：为什么需要 KuaiFetch？

浏览器自带的 `fetch()` 就像“毛坯房”，虽然能发请求，但每次用都得自己做一堆苦力活：

1. **得写两遍 `await`**：第一次只拿到“快递单”（响应头），还得再 `await res.json()` 才能拆箱拿数据。
2. **404 / 500 居然不报错**：只要网没断，哪怕后端已经崩了，原生 `fetch` 依然当成“成功”，你每次都得手写 `if (!res.ok) throw ...`。
3. **发 POST 非常啰嗦**：每次都要手写 `method: 'POST'`、写请求头、再手动 `JSON.stringify()`。
4. **接口卡死不会自动停**：原生 `fetch` 默认没有超时机制，服务器卡住时页面可能永远转圈。

### 对比一下就懂了

**❌ 原生 `fetch`（每次提交数据都要写这一大坨）：**
```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000);

const res = await fetch('http://localhost:3000/api/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: '你好', body: '第一条数据' }),
  signal: controller.signal,
});

if (!res.ok) {
  throw new Error('请求失败：' + res.status);
}
const result = await res.json();
```

**✅ 使用 `KuaiFetch`（一行搞定，上面那些细节全部自动处理）：**
```js
const result = await kf.post('http://localhost:3000/api/posts', {
  title: '你好',
  body: '第一条数据',
});
```

---

## ✨ 核心特性

- **极度轻量**：单文件约 65 行纯原生 JS，**0 第三方依赖**，看懂源码只要 3 分钟。
- **自动拆箱 & 打包**：发对象自动转 JSON，传 `FormData` 上传文件时自动放行不破坏格式；收到 204 空响应或纯文本也不会报错。
- **结构化报错（`KuaiError`）**：404、500、断网、超时统一进 `catch`，还能直接拿到 `err.status`（状态码）和 `err.data`（后端原始报错信息）。
- **自带超时熔断**：默认 10 秒自动掐断死连接，防止页面无限加载。
- **多实例隔离 + 双钩子**：用 `createKuaiFetch()` 一键配置 `baseURL`、统一带登录 Token、统一处理登录过期。
- **原生代码提示**：附带 `kuaifetch.d.ts`，在 WebStorm / VS Code 里敲代码自带中文参数提示。

---

## 🚀 30 秒快速上手

不需要装 Webpack、Vite 或任何打包工具，选一种最适合你的方式即可。

### 方式一：纯 HTML 网页直接用（推荐新手，复制即跑）

把 `<script>` 加上 `type="module"`，直接通过 CDN 引入：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>KuaiFetch 快速体验</title>
</head>
<body>
  <button id="btn">点我拉取测试数据</button>
  <pre id="output">等待点击...</pre>

  <script type="module">
    // 直接从 CDN 引入，零下载、零配置
    import { kf } from '[https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.js](https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.js)';

    document.getElementById('btn').onclick = async () => {
      const output = document.getElementById('output');
      output.textContent = '请求中...';

      try {
        const user = await kf.get('[https://jsonplaceholder.typicode.com/users/1](https://jsonplaceholder.typicode.com/users/1)');
        output.textContent = JSON.stringify(user, null, 2);
      } catch (err) {
        output.textContent = `出错了（状态码 ${err.status}）：${err.message}`;
      }
    };
  </script>
</body>
</html>
```

### 方式二：下载到本地使用

直接把仓库里的 `kuaifetch.js`（以及可选的 `kuaifetch.d.ts`）复制到你的项目目录中引入：

```js
import { kf, createKuaiFetch } from './kuaifetch.js';
```

### 方式三：在 Node.js（18+）中使用

Node 18 及以上版本原生内置 `fetch`，可以直接运行（确保 `package.json` 中有 `"type": "module"` 或文件后缀为 `.mjs`）：

```js
import { kf } from './kuaifetch.js';

const data = await kf.get('[https://jsonplaceholder.typicode.com/todos/1](https://jsonplaceholder.typicode.com/todos/1)');
console.log(data);
```

---

## 📖 常见场景抄作业

### 1. GET 拉取数据 & 自动拼查询参数

不用再自己手动拼 `?page=1&keyword=xxx` 了，直接传 `params`（值为 `null` 或 `undefined` 会自动过滤）：

```js
// 实际请求：[https://api.example.com/articles?page=1&limit=20](https://api.example.com/articles?page=1&limit=20)
const list = await kf.get('[https://api.example.com/articles](https://api.example.com/articles)', {
  params: {
    page: 1,
    limit: 20,
    keyword: null, // 会被自动忽略
  },
});
```

### 2. POST / PUT / PATCH 提交数据

直接把 JS 对象作为第二个参数传进去，自动帮你加上 `Content-Type: application/json` 并转换成 JSON 字符串：

```js
const created = await kf.post('http://localhost:3000/api/posts', {
  title: '我的第一篇文章',
  author: 'TuKuai',
});
```

### 3. 上传文件（`FormData`）

直接传 `FormData` 即可，`KuaiFetch` 会智能识别，**不会**强行把它改写成 JSON：

```js
const form = new FormData();
form.append('avatar', fileInput.files[0]);

await kf.post('http://localhost:3000/api/upload', form);
```

### 4. 为你的项目创建一个“专属请求器”（强烈推荐）

当你的网站有十几个接口都要请求同一个后端、并且都需要带登录凭证（Token）时，用 `createKuaiFetch` 建一个统一入口文件（比如 `api.js`）：

```js
import { createKuaiFetch } from './kuaifetch.js';

export const api = createKuaiFetch({
  // 统一域名和前缀，以后发请求只写相对路径即可
  baseURL: 'http://localhost:3000/api',

  // 统一超时时间：8 秒没响应自动报错
  timeout: 8000,

  // 每次发请求前自动执行（适合自动塞入登录 Token）
  onRequest(config) {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  },

  // 任意接口出错时统一触发（适合弹窗提示或踢回登录页）
  onError(err) {
    if (err.status === 401) {
      alert('登录已过期，请重新登录');
    }
  },
});
```

之后在任意业务页面里使用都极其清爽：

```js
import { api } from './api.js';

const posts = await api.get('/posts');
await api.post('/posts', { title: '新动态' });
await api.delete('/posts/1');
```

### 5. 优雅地处理错误 & 单独设置超时

所有失败情况都会抛出统一的 `KuaiError` 对象：

```js
import { kf, KuaiError } from './kuaifetch.js';

try {
  // 单次请求单独设置 3 秒超时
  const data = await kf.get('[https://api.example.com/slow](https://api.example.com/slow)', { timeout: 3000 });
  console.log(data);
} catch (err) {
  if (err instanceof KuaiError) {
    console.log('错误提示:', err.message); // 例如 "请求超时 (3000ms)" 或后端返回的提示
    console.log('状态码:', err.status);    // HTTP 状态码，断网/超时为 0
    console.log('后端原始数据:', err.data);
  }
}
```

---

## 📚 API 速查表

### 请求方法

| 方法 | 说明 | 示例 |
| :--- | :--- | :--- |
| `kf.get(url, opts?)` | 获取数据 | `kf.get('/users', { params: { page: 1 } })` |
| `kf.post(url, body?, opts?)` | 新增 / 提交数据 | `kf.post('/users', { name: 'Tom' })` |
| `kf.put(url, body?, opts?)` | 全量更新数据 | `kf.put('/users/1', { name: 'Jerry' })` |
| `kf.patch(url, body?, opts?)` | 局部更新数据 | `kf.patch('/users/1', { age: 20 })` |
| `kf.delete(url, opts?)` | 删除数据 | `kf.delete('/users/1')` |
| `kf.request(method, url, opts?)` | 自定义任意 HTTP 方法 | `kf.request('HEAD', '/health')` |

### `createKuaiFetch(defaults)` 配置项

| 参数 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `baseURL` | `string` | `''` | 接口基础路径（传完整 `http://...` 地址时自动跳过拼接） |
| `timeout` | `number` | `10000` | 默认超时毫秒数，设为 `0` 表示关闭超时 |
| `headers` | `HeadersInit` | `{}` | 默认携带的请求头 |
| `onRequest` | `Function` | `undefined` | 请求发出前的拦截钩子 `(config, url) => config` |
| `onError` | `Function` | `undefined` | 请求出错时的统一回调 `(err: KuaiError) => void` |

---

## ❓ 小白避坑指南（FAQ）

**1. 我在本地新建了 `index.html` 引入 `./kuaifetch.js`，直接双击打开为什么报错？**  
出于安全限制，浏览器禁止在 `file://` 协议下直接加载 `type="module"` 模块。请用本地服务器打开它：
- 在 WebStorm 中点击右上角浏览器图标直接预览；
- 或者在项目目录打开终端，运行 `npx serve` 后访问提示的 `http://localhost:...` 地址。

**2. 为什么请求某些第三方网站接口时，控制台报红字 `CORS policy` 错误？**  
这不是 `KuaiFetch` 的 Bug，而是浏览器的**同源安全策略**：浏览器不允许网页随便读取没有开放跨域权限的其他域名数据。  
**解决办法**：通过自己的后端服务器或 Cloudflare Worker 做一层转发，在响应头里加上 `Access-Control-Allow-Origin` 放行即可（服务器之间通信没有跨域限制）。

**3. 在 HTML 按钮的 `onclick="...()"` 里怎么调用？**  
`<script type="module">` 里的变量默认是局部作用域，不会自动挂到全局。如果习惯写行内 `onclick`，顺手挂一句即可：
```js
import { kf } from './kuaifetch.js';
window.kf = kf;
```

---

## 🧪 运行测试

本项目使用 Node.js 原生测试模块，无需 `npm install` 安装任何依赖。确保本机安装了 **Node.js 18+**，在根目录执行：

```bash
npm test
```

看到 8 项测试全部显示绿色 `✔` 即表示运行正常。

---

## 📄 License

[MIT](./LICENSE) © TuKuai