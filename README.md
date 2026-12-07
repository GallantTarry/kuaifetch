# ⚡ KuaiFetch

> **装在网页里的“自动收发室”**——约 65 行源码、0 第三方依赖的现代 `fetch` 轻量级封装库。  
> 负责帮你面前的电脑或手机，安全、省心地和远方服务器交换数据。

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#)
[![ESM](https://img.shields.io/badge/module-ESM-blue.svg)](#)

---

## 💡 抛开代码：它到底在真实世界里干什么？

互联网的本质其实特别简单：**两台隔着网线或 Wi-Fi 的电脑在互相传小纸条**。

当你打开一个网页时，网页文件（HTML / CSS）会被下载到**你的电脑或手机内存**里运行。它就像一张画好了精美边框的空白表格——本身没有活数据，所有会实时变化的数据，全存在**远方机房服务器的硬盘里**。

```text
┌──────────────────────┐                            ┌──────────────────────┐
│   💻 你的电脑 / 手机   │ ── 要数据 / 存数据 (Wi-Fi) ─▶ │   🖥️ 远方服务器硬盘   │
│  (网页界面，负责展示)  │ ◀─── 返回最新数据 / 回执 ─── │  (数据库，负责存数据)  │
└──────────────────────┘                            └──────────────────────┘
                                     ▲
                         KuaiFetch 就是中间的“自动收发室”
```

`KuaiFetch` 每天就帮你干这两件事：

1. **伸手向服务器“要数据”（GET）**  
   网页刚打开时只有壳子，需要从远方服务器的硬盘里把最新数据拉到你屏幕上。  
   *例如：拉取你的开源工具实时下载量、游戏全服排行榜、博客里的访客评论列表。*

2. **把新数据“存进”服务器硬盘（POST）**  
   你在网页输入框里打的字，默认只活在浏览器临时内存里，一刷新就没了。通过它发给服务器写进硬盘，下次换手机或者别人在另一座城市打开，都能看到这条记录。  
   *例如：提交一条网站留言、上传一局游戏的新高分、把本地照片上传为头像。*

---

## 🤔 浏览器自带 `fetch`，为什么还要多套一层 KuaiFetch？

浏览器确实自带了一个跑腿工具叫 `fetch`，但现实世界里的网络和设备**非常不可靠**，直接裸用很容易踩坑：

* **手机进电梯 / 断网 / 服务器卡死**：原生 `fetch` 默认没有超时，会在门口傻等到天荒地老，网页一直转圈卡死。  
  👉 **`KuaiFetch` 自带秒表**：默认 10 秒没回音就自动掐断连接，明确告诉你“请求超时了”。
* **服务器崩了（500）或没登录（401）**：只要网线没断，哪怕对方回了一句“找不到页面”或“我崩了”，原生 `fetch` 依然当成成功，不拉警报。  
  👉 **`KuaiFetch` 会开箱验货**：一看到状态码不对立刻报错，并把状态码和后端的真实报错信息打包成一个 `KuaiError` 递给你。
* **每次寄快递都得自己装盒、贴单、拆箱**：每次发数据都要手写 `JSON.stringify()`、手动填请求头、收到后再 `await res.json()` 拆箱，遇到空响应还会直接崩掉。  
  👉 **`KuaiFetch` 全自动打包拆箱**：普通对象自动转 JSON，传文件（`FormData`）自动原样放行，收到 204 空响应或纯文本也能稳稳接住。

### 一眼看懂差别

**❌ 原生 `fetch`（每次提交数据都要写这一大段）：**
```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 10000);

const res = await fetch('http://localhost:3000/api/posts', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: '你好', body: '存进服务器硬盘！' }),
  signal: controller.signal,
});

if (!res.ok) throw new Error('请求失败：' + res.status);
const result = await res.json();
```

**✅ 使用 `KuaiFetch`（一行搞定，脏活累活全在底层自动完成）：**
```js
const result = await kf.post('http://localhost:3000/api/posts', {
  title: '你好',
  body: '存进服务器硬盘！',
});
```

---

## 🚀 30 秒直接跑起来

不需要安装 Webpack、Vite 等任何打包工具，下面三种方式任选其一即可。

### 方式一：纯 HTML 网页直接体验（最推荐，复制即用）

把 `<script>` 加上 `type="module"`，直接通过 CDN 引入：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>KuaiFetch 快速体验</title>
</head>
<body>
  <button id="btn">向远方服务器要一条数据</button>
  <pre id="output">等待点击...</pre>

  <script type="module">
    import { kf } from '[https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.js](https://cdn.jsdelivr.net/gh/GallantTarry/kuaifetch@main/kuaifetch.js)';

    document.getElementById('btn').onclick = async () => {
      const output = document.getElementById('output');
      output.textContent = '正在通过网络请求服务器...';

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

### 方式二：复制到自己的项目目录里

把本仓库的 `kuaifetch.js`（想要编辑器弹出中文提示就顺手带上 `kuaifetch.d.ts`）复制到你的项目里直接引入：

```js
import { kf, createKuaiFetch } from './kuaifetch.js';
```

### 方式三：在 Node.js（18+）里用

Node 18 及以上原生内置了 `fetch`，直接引入即可（确保 `package.json` 里有 `"type": "module"` 或文件后缀为 `.mjs`）：

```js
import { kf } from './kuaifetch.js';

const todo = await kf.get('[https://jsonplaceholder.typicode.com/todos/1](https://jsonplaceholder.typicode.com/todos/1)');
console.log(todo);
```

---

## 📖 日常 5 个真实场景，直接抄作业

### 1. 向服务器要数据，顺便带筛选条件（GET）

不用自己手动拼 `?page=1&keyword=xxx`，直接丢给 `params`（值为 `null` 或 `undefined` 的会自动跳过）：

```js
// 实际发往：[https://api.example.com/comments?page=1&limit=20](https://api.example.com/comments?page=1&limit=20)
const comments = await kf.get('[https://api.example.com/comments](https://api.example.com/comments)', {
  params: {
    page: 1,
    limit: 20,
    keyword: null, // 自动忽略
  },
});
```

### 2. 把表单/留言存进服务器硬盘（POST）

把要存的数据写成普通对象传给第二个参数就行：

```js
const receipt = await kf.post('http://localhost:3000/api/messages', {
  author: 'TuKuai',
  content: '这是一条真正写进数据库的留言',
});
console.log('服务器分配的新 ID：', receipt.id);
```

### 3. 把本地图片/文件传给服务器（FormData）

直接传 `FormData`，`KuaiFetch` 认得出来这是文件，不会瞎改成 JSON 把文件搞坏：

```js
const form = new FormData();
form.append('avatar', fileInput.files[0]);

await kf.post('http://localhost:3000/api/upload', form);
```

### 4. 给整个网站配一个“专属收发室”（推荐）

当你的网站有十几个页面都要连**同一台后端服务器**，或者每次出门都要带上用户的“登录身份证（Token）”时，用 `createKuaiFetch` 建一个统一配置文件（比如 `api.js`）：

```js
import { createKuaiFetch } from './kuaifetch.js';

export const api = createKuaiFetch({
  // 统一服务器地址前缀，以后只写短路径就行
  baseURL: 'http://localhost:3000/api',

  // 全局秒表：8 秒没回音就掐断
  timeout: 8000,

  // 每次出门前自动检查：如果本地存了登录凭证，自动塞进请求头里
  onRequest(config) {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  },

  // 只要任何一个接口出错，这里都能统一收到消息
  onError(err) {
    if (err.status === 401) {
      alert('登录已过期，请重新登录');
    }
  },
});
```

以后在任意页面里调用，清爽到极致：

```js
import { api } from './api.js';

const list = await api.get('/posts');                 // 拉列表
await api.post('/posts', { title: '新文章' });        // 存文章
await api.delete('/posts/1');                         // 删文章
```

### 5. 接住断网、超时和服务器报错（`KuaiError`）

不管是网断了、超时了，还是服务器返回 404/500，全都会整齐地进到 `catch` 里：

```js
import { kf, KuaiError } from './kuaifetch.js';

try {
  // 也可以给某一次请求单独设 3 秒超时
  const data = await kf.get('[https://api.example.com/slow](https://api.example.com/slow)', { timeout: 3000 });
  console.log(data);
} catch (err) {
  if (err instanceof KuaiError) {
    console.log('发生了什么:', err.message); // 例如 "请求超时 (3000ms)" 或后端返回的提示
    console.log('状态码:', err.status);      // 404 / 500 等；断网或超时为 0
    console.log('服务器原文:', err.data);
  }
}
```

---

## 📚 API 速查表

### 常用方法

| 方法 | 干什么用 | 写法示例 |
| :--- | :--- | :--- |
| `kf.get(url, opts?)` | 向服务器要数据 | `kf.get('/users', { params: { page: 1 } })` |
| `kf.post(url, body?, opts?)` | 往服务器存新数据 / 传文件 | `kf.post('/users', { name: 'Tom' })` |
| `kf.put(url, body?, opts?)` | 整体覆盖更新一条数据 | `kf.put('/users/1', { name: 'Jerry' })` |
| `kf.patch(url, body?, opts?)` | 只改一条数据里的几个字段 | `kf.patch('/users/1', { age: 25 })` |
| `kf.delete(url, opts?)` | 让服务器删掉某条数据 | `kf.delete('/users/1')` |
| `kf.request(method, url, opts?)` | 自己指定任意 HTTP 方法 | `kf.request('HEAD', '/health')` |

### `createKuaiFetch(defaults)` 配置项

| 参数 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `baseURL` | `''` | 统一接口前缀（如果请求时传了完整的 `https://...`，会自动跳过前缀） |
| `timeout` | `10000` | 超时毫秒数（默认 10 秒），传 `0` 表示关闭超时 |
| `headers` | `{}` | 每次请求默认附带的请求头 |
| `onRequest` | `undefined` | 请求发出前的钩子，常用来动态塞入登录 Token |
| `onError` | `undefined` | 请求失败时的全局回调，常用来统一弹窗或处理 401 登录过期 |

---

## 📁 仓库里这些文件分别干嘛用？

真正运行的核心代码**只有 `kuaifetch.js` 这一个文件**，其余都是辅助配件：

| 文件 | 作用 |
| :--- | :--- |
| `kuaifetch.js` | **唯一的核心本体**（约 65 行），网页实际运行的就是它 |
| `kuaifetch.d.ts` | 给编辑器看的**中文说明书**，敲 `kf.` 时弹出参数提示（运行时不执行） |
| `package.json` | 仓库的“身份证”，写明项目名称、版本和入口文件 |
| `test.mjs` | 离线自动质检脚本，用本机临时模拟服务器验证 8 种常见网络场景 |
| `.gitignore` | 告诉 Git 哪些本地编辑器临时文件不要上传到 GitHub |

---

## ❓ 新手最常踩的 3 个坑

**1. 我在本地建了 `index.html`，双击打开后控制台报错，发不出请求？**  
浏览器出于安全规定，禁止直接双击文件（`file://` 路径）加载 `type="module"` 模块。  
👉 **解决**：用本地服务器打开它（比如在 WebStorm 右上角点浏览器图标预览，或在终端运行 `npx serve` 后打开提示的 `http://localhost:...` 地址）。

**2. 去请求别人的网站接口，控制台爆红字 `CORS policy` 怎么办？**  
这不是 `KuaiFetch` 的问题，而是**浏览器的防盗门（同源策略）**：浏览器不让你的网页随便去偷读别人网站的接口，除非对方服务器明确亮绿灯。  
👉 **解决**：用你自己的后端服务器或 Cloudflare Worker 做一层中转（两台服务器之间互相传数据不受浏览器跨域限制），中转时加上 `Access-Control-Allow-Origin` 放行头再传回给你的网页即可。

**3. 我习惯在按钮上直接写 `<button onclick="test()">`，怎么用 `kf`？**  
`<script type="module">` 里的变量默认对外隐藏，顺手挂到 `window` 上就能全局访问了：
```js
import { kf } from './kuaifetch.js';
window.kf = kf;
```

---

## 🧪 本地跑一遍自动质检

不用 `npm install` 装任何依赖，只要电脑装了 **Node.js 18+**，在仓库目录打开终端运行：

```bash
npm test
```

看到 8 项测试全部显示绿色 `✔`，就说明整个“收发室”运转正常。

---

## 📄 License

[MIT](./LICENSE) © TuKuai