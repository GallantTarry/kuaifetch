import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import kf from './kuaifetch.js';

let server;
let baseURL;
let flakyCount = 0;

before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (req.method === 'GET' && url.pathname === '/api/users') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        page: url.searchParams.get('page'),
        keyword: url.searchParams.get('keyword'),
        hasEmpty: url.searchParams.has('empty'),
        auth: req.headers.authorization || null,
      }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/posts') {
      let body = '';
      req.on('data', chunk => { body += chunk; });
      req.on('end', () => {
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          id: 101,
          contentType: req.headers['content-type'],
          received: JSON.parse(body),
        }));
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/upload') {
      let size = 0;
      req.on('data', chunk => { size += chunk.length; });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ contentType: req.headers['content-type'], size }));
      });
      return;
    }

    if (req.method === 'DELETE' && url.pathname === '/api/items/1') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/text') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('hello kuaifetch');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/error-json') {
      res.writeHead(400, { 'Content-Type': 'application/json', 'X-Trace-Id': 'err-400' });
      res.end(JSON.stringify({ message: '参数格式错误', code: 'BAD_PARAM' }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/error-html') {
      res.writeHead(502, { 'Content-Type': 'text/html' });
      res.end('<h1>502 Bad Gateway</h1>');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/slow') {
      const timer = setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }, 300);
      req.on('close', () => clearTimeout(timer));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/file.bin') {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'X-File-Name': 'demo.bin' });
      res.end(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
      return;
    }

    if (req.method === 'HEAD' && url.pathname === '/api/file.bin') {
      res.writeHead(200, { 'Content-Length': '4', 'X-File-Name': 'demo.bin' });
      res.end();
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/stream') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8' });
      res.write('你好，');
      setTimeout(() => res.end('土块！'), 40);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/flaky') {
      flakyCount += 1;
      if (flakyCount < 3) {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end('Service Unavailable');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ recovered: true, tries: flakyCount }));
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseURL = `http://127.0.0.1:${port}/api`;
});

after(() => {
  server.closeAllConnections?.();
  server.close();
});

describe('kf 极简全能测试', () => {
  it('1. 直接调用 kf(url) 和 kf(url, { method, body })', async () => {
    const user = await kf(`${baseURL}/users`, { params: { page: 1 } });
    assert.equal(user.page, '1');

    const created = await kf(`${baseURL}/posts`, {
      method: 'POST',
      body: { title: 'direct' },
    });
    assert.equal(created.id, 101);
    assert.deepEqual(created.received, { title: 'direct' });
  });

  it('2. GET 请求自动拼接 params 并过滤 null/undefined', async () => {
    const data = await kf.get(`${baseURL}/users`, {
      params: { page: 2, keyword: 'tukuai', empty: null, skip: undefined },
    });
    assert.equal(data.page, '2');
    assert.equal(data.keyword, 'tukuai');
    assert.equal(data.hasEmpty, false);
  });

  it('3. POST 自动将普通对象转为 JSON 并设置 Content-Type', async () => {
    const api = kf.create({ baseURL });
    const res = await api.post('/posts', { title: 'Hello', count: 3 });
    assert.equal(res.id, 101);
    assert.match(res.contentType, /application\/json/);
    assert.deepEqual(res.received, { title: 'Hello', count: 3 });
  });

  it('4. 上传 FormData 时保持 multipart/form-data 不被覆盖', async () => {
    const api = kf.create({ baseURL });
    const form = new FormData();
    form.append('name', 'demo.txt');
    const res = await api.post('/upload', form);
    assert.match(res.contentType, /multipart\/form-data/);
    assert.ok(res.size > 0);
  });

  it('5. 正确处理 204 空响应（含 del 简写）和纯文本响应', async () => {
    const api = kf.create({ baseURL });
    assert.equal(await api.del('/items/1'), null);
    assert.equal(await api('/text'), 'hello kuaifetch');
  });

  it('6. 非 2xx 抛出结构化 kf.Error（保留 status、headers 和 message）', async () => {
    const api = kf.create({ baseURL });
    await assert.rejects(
      () => api('/error-json'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 400);
        assert.equal(err.message, '参数格式错误');
        assert.equal(err.data.code, 'BAD_PARAM');
        assert.equal(err.headers.get('x-trace-id'), 'err-400');
        return true;
      }
    );
  });

  it('7. 遇到 502 HTML 报错页时安全降级，不抛出 SyntaxError', async () => {
    const api = kf.create({ baseURL });
    await assert.rejects(
      () => api('/error-html'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 502);
        assert.match(err.data, /502 Bad Gateway/);
        return true;
      }
    );
  });

  it('8. 请求超过 timeout 自动熔断并提示超时', async () => {
    const api = kf.create({ baseURL, timeout: 60 });
    await assert.rejects(
      () => api('/slow'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.match(err.message, /请求超时/);
        return true;
      }
    );
  });

  it('9. onRequest 注入 Token & onError 全局捕获错误', async () => {
    let caughtError = null;
    const api = kf.create({
      baseURL,
      onRequest(config) {
        config.headers.set('Authorization', 'Bearer secret-token');
      },
      onError(err) {
        caughtError = err;
      },
    });
    const user = await api('/users');
    assert.equal(user.auth, 'Bearer secret-token');

    await assert.rejects(() => api('/error-json'));
    assert.ok(caughtError instanceof kf.Error);
    assert.equal(caughtError.status, 400);
  });

  it('10. 支持二进制下载（blob & arrayBuffer）不损坏字节', async () => {
    const api = kf.create({ baseURL });
    const buf = await api('/file.bin', { responseType: 'arrayBuffer' });
    assert.deepEqual([...new Uint8Array(buf)], [0x89, 0x50, 0x4e, 0x47]);

    const blob = await api('/file.bin', { responseType: 'blob' });
    assert.equal(blob.size, 4);
  });

  it('11. 支持 HEAD 探测与 raw 流式逐块读取', async () => {
    const api = kf.create({ baseURL });
    const headRes = await api.head('/file.bin');
    assert.equal(headRes.headers.get('x-file-name'), 'demo.bin');

    const streamRes = await api('/stream', { responseType: 'raw' });
    const reader = streamRes.body.getReader();
    const decoder = new TextDecoder();
    let full = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      full += decoder.decode(value, { stream: true });
    }
    assert.equal(full, '你好，土块！');
  });

  it('12. 支持弱网 / 5xx 自动重试直到成功', async () => {
    flakyCount = 0;
    const api = kf.create({ baseURL });
    const res = await api('/flaky', { retry: 2, retryDelay: 20 });
    assert.equal(res.recovered, true);
    assert.equal(res.tries, 3);
  });

  it('13. 支持外部 AbortController 手动取消（不误判超时、不触发重试）', async () => {
    const api = kf.create({ baseURL, retry: 2 });
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 30);

    await assert.rejects(
      () => api('/slow', { signal: ac.signal }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.message, '请求已取消');
        return true;
      }
    );
  });
});