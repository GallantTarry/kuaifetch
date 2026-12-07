import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { kf, createKuaiFetch, KuaiError } from './kuaifetch.js';

let server;
let baseURL;

// 测试前：在本地随机空闲端口启动一个临时模拟后端
before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    // 1. 普通 GET + 查询参数 + 请求头回显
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

    // 2. POST JSON 数据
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

    // 3. POST FormData 文件上传（验证不被强行改成 application/json）
    if (req.method === 'POST' && url.pathname === '/api/upload') {
      let size = 0;
      req.on('data', chunk => { size += chunk.length; });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          contentType: req.headers['content-type'],
          size,
        }));
      });
      return;
    }

    // 4. 204 空响应（常见于 DELETE 删除成功）
    if (req.method === 'DELETE' && url.pathname === '/api/items/1') {
      res.writeHead(204);
      res.end();
      return;
    }

    // 5. 纯文本响应
    if (req.method === 'GET' && url.pathname === '/api/text') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('hello kuaifetch');
      return;
    }

    // 6. 后端返回 400 JSON 业务错误
    if (req.method === 'GET' && url.pathname === '/api/error-json') {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: '参数格式错误', code: 'BAD_PARAM' }));
      return;
    }

    // 7. 网关返回 502 HTML 报错页（验证 JSON 解析不会崩）
    if (req.method === 'GET' && url.pathname === '/api/error-html') {
      res.writeHead(502, { 'Content-Type': 'text/html' });
      res.end('<h1>502 Bad Gateway</h1>');
      return;
    }

    // 8. 慢接口（测试超时熔断）
    if (req.method === 'GET' && url.pathname === '/api/slow') {
      const timer = setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }, 300);
      req.on('close', () => clearTimeout(timer));
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseURL = `http://127.0.0.1:${port}/api`; });  // 测试后：关闭临时服务器 after(() => { server.closeAllConnections?.(); server.close(); });  describe('KuaiFetch 核心功能测试', () => { it('GET 请求自动拼接 params 并过滤 null/undefined', async () => { const data = await kf.get(`${baseURL}/users`, {
      params: { page: 2, keyword: 'tukuai', empty: null, skip: undefined },
    });
    assert.equal(data.page, '2');
    assert.equal(data.keyword, 'tukuai');
    assert.equal(data.hasEmpty, false);
  });

  it('POST 自动将普通对象转为 JSON 并设置 Content-Type', async () => {
    const api = createKuaiFetch({ baseURL });
    const res = await api.post('/posts', { title: 'Hello', count: 3 });
    assert.equal(res.id, 101);
    assert.match(res.contentType, /application\/json/);
    assert.deepEqual(res.received, { title: 'Hello', count: 3 });
  });

  it('上传 FormData 时保持 multipart/form-data 不被覆盖', async () => {
    const api = createKuaiFetch({ baseURL });
    const form = new FormData();
    form.append('name', 'demo.txt');
    const res = await api.post('/upload', form);
    assert.match(res.contentType, /multipart\/form-data/);
    assert.ok(res.size > 0);
  });

  it('正确处理 204 空响应和纯文本响应', async () => {
    const api = createKuaiFetch({ baseURL });
    const deleted = await api.delete('/items/1');
    assert.equal(deleted, null);

    const text = await api.get('/text');
    assert.equal(text, 'hello kuaifetch');
  });

  it('非 2xx 响应抛出结构化 KuaiError（保留 status 和后端 message）', async () => {
    const api = createKuaiFetch({ baseURL });
    await assert.rejects(
      () => api.get('/error-json'),
      (err) => {
        assert.ok(err instanceof KuaiError);
        assert.equal(err.status, 400);
        assert.equal(err.message, '参数格式错误');
        assert.equal(err.data.code, 'BAD_PARAM');
        return true;
      }
    );
  });

  it('遇到 502 HTML 报错页时安全降级，不抛出 SyntaxError', async () => {
    const api = createKuaiFetch({ baseURL });
    await assert.rejects(
      () => api.get('/error-html'),
      (err) => {
        assert.ok(err instanceof KuaiError);
        assert.equal(err.status, 502);
        assert.match(err.data, /502 Bad Gateway/);
        return true;
      }
    );
  });

  it('请求超过 timeout 时自动熔断并提示超时', async () => {
    const api = createKuaiFetch({ baseURL, timeout: 60 });
    await assert.rejects(
      () => api.get('/slow'),
      (err) => {
        assert.ok(err instanceof KuaiError);
        assert.equal(err.status, 0);
        assert.match(err.message, /请求超时/);
        return true;
      }
    );
  });

  it('onRequest 拦截器注入 Token & onError 全局捕获错误', async () => {
    let caughtError = null;
    const api = createKuaiFetch({
      baseURL,
      onRequest(config) {
        config.headers.set('Authorization', 'Bearer secret-token');
      },
      onError(err) {
        caughtError = err;
      },
    });

    const user = await api.get('/users');
    assert.equal(user.auth, 'Bearer secret-token');

    await assert.rejects(() => api.get('/error-json'));
    assert.ok(caughtError instanceof KuaiError);
    assert.equal(caughtError.status, 400);
  });
});