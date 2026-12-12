import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import kf from './kuaifetch.js';

let server;
let baseURL;
let flakyCount = 0;
let flakyPostCount = 0;
let slowCount = 0;
let slowJsonCount = 0;
let badJsonCount = 0;
let rateLimitCount = 0;
let methodSwapCount = 0;

before(async () => {
  server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (req.method === 'GET' && url.pathname === '/api') {
      res.writeHead(200, { 'Content-Type': 'Application/JSON; charset=utf-8' });
      res.end(JSON.stringify({
        root: true,
        page: url.searchParams.get('page'),
      }));
      return;
    }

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
      req.on('data', (chunk) => { body += chunk; });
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
      req.on('data', (chunk) => { size += chunk.length; });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ contentType: req.headers['content-type'], size }));
      });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/form') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ contentType: req.headers['content-type'], body }));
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
      res.end(JSON.stringify({ message: 'Invalid parameter', code: 'BAD_PARAM' }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/error-nested') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Invalid API key', type: 'auth_error' } }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/error-html') {
      res.writeHead(502, { 'Content-Type': 'text/html' });
      res.end('<h1>502 Bad Gateway</h1>');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/bad-json') {
      badJsonCount += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('not-valid-json{{{');
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/slow') {
      slowCount += 1;
      const timer = setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      }, 300);
      req.on('close', () => clearTimeout(timer));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/slow-json-body') {
      slowJsonCount += 1;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.write('{"partial":');
      const timer = setTimeout(() => {
        res.end('true}');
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
      res.write('Hello, ');
      setTimeout(() => res.end('TuKuai!'), 40);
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

    if (req.method === 'POST' && url.pathname === '/api/flaky-post') {
      flakyPostCount += 1;
      if (flakyPostCount < 3) {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end('Service Unavailable');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ recovered: true, tries: flakyPostCount }));
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/rate-limit') {
      rateLimitCount += 1;
      if (rateLimitCount === 1) {
        res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '0.06' });
        res.end(JSON.stringify({ message: 'Too Many Requests' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, tries: rateLimitCount }));
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/method-swap') {
      methodSwapCount += 1;
      res.writeHead(503, { 'Content-Type': 'text/plain' });
      res.end('Downstream Busy');
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseURL = `http://127.0.0.1:${port}/api`;
});

after(() => {
  server.closeAllConnections?.();
  server.close();
});

describe('KuaiFetch offline unit tests', () => {
  it('1. Direct calls kf(url) and kf(url, { method, body })', async () => {
    const user = await kf(`${baseURL}/users`, { params: { page: 1 } });
    assert.equal(user.page, '1');

    const created = await kf(`${baseURL}/posts`, {
      method: 'POST',
      body: { title: 'direct' },
    });
    assert.equal(created.id, 101);
    assert.deepEqual(created.received, { title: 'direct' });
  });

  it('2. GET appends params and skips null/undefined', async () => {
    const data = await kf.get(`${baseURL}/users`, {
      params: { page: 2, keyword: 'tukuai', empty: null, skip: undefined },
    });
    assert.equal(data.page, '2');
    assert.equal(data.keyword, 'tukuai');
    assert.equal(data.hasEmpty, false);
  });

  it('3. POST serializes plain objects to JSON and sets Content-Type', async () => {
    const api = kf.create({ baseURL });
    const res = await api.post('/posts', { title: 'Hello', count: 3 });
    assert.equal(res.id, 101);
    assert.match(res.contentType, /application\/json/);
    assert.deepEqual(res.received, { title: 'Hello', count: 3 });
  });

  it('4. Uploading FormData preserves multipart/form-data', async () => {
    const api = kf.create({ baseURL });
    const form = new FormData();
    form.append('name', 'demo.txt');
    const res = await api.post('/upload', form);
    assert.match(res.contentType, /multipart\/form-data/);
    assert.ok(res.size > 0);
  });

  it('5. Handles 204 empty responses (including del alias) and plain text', async () => {
    const api = kf.create({ baseURL });
    assert.equal(await api.del('/items/1'), null);
    assert.equal(await api('/text'), 'hello kuaifetch');
  });

  it('6. Non-2xx throws structured kf.Error with status, headers, and message', async () => {
    const api = kf.create({ baseURL });
    await assert.rejects(
      () => api('/error-json'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 400);
        assert.equal(err.message, 'Invalid parameter');
        assert.equal(err.data.code, 'BAD_PARAM');
        assert.equal(err.headers.get('x-trace-id'), 'err-400');
        return true;
      }
    );
  });

  it('7. 502 HTML error pages fall back to text without SyntaxError', async () => {
    const api = kf.create({ baseURL });
    await assert.rejects(
      () => api('/error-html'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 502);
        assert.equal(err.message, 'HTTP 502 Bad Gateway');
        assert.match(err.data, /502 Bad Gateway/);
        return true;
      }
    );
  });

  it('8. Aborts requests exceeding timeout with a timeout message', async () => {
    const api = kf.create({ baseURL, timeout: 60 });
    await assert.rejects(
      () => api('/slow'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.match(err.message, /Request timed out/);
        assert.ok(err.cause);
        return true;
      }
    );
  });

  it('9. onRequest injects auth header & onError catches errors globally', async () => {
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

  it('10. Binary downloads (blob & arrayBuffer) preserve bytes', async () => {
    const api = kf.create({ baseURL });
    const buf = await api('/file.bin', { responseType: 'arrayBuffer' });
    assert.deepEqual([...new Uint8Array(buf)], [0x89, 0x50, 0x4e, 0x47]);

    const blob = await api('/file.bin', { responseType: 'blob' });
    assert.equal(blob.size, 4);
  });

  it('11. Supports HEAD requests and raw chunked streaming', async () => {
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
    full += decoder.decode();
    assert.equal(full, 'Hello, TuKuai!');
  });

  it('12. Retries transient 5xx responses until success', async () => {
    flakyCount = 0;
    const api = kf.create({ baseURL });
    const res = await api('/flaky', { retry: 2, retryDelay: 20 });
    assert.equal(res.recovered, true);
    assert.equal(res.tries, 3);
  });

  it('13. External AbortController cancels without triggering retry', async () => {
    slowCount = 0;
    const api = kf.create({ baseURL, retry: 2, retryDelay: 20 });
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 30);

    await assert.rejects(
      () => api('/slow', { signal: ac.signal }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.message, 'Request aborted');
        return true;
      }
    );
    assert.equal(slowCount, 1);
  });

  it('14. Extracts nested error.message payloads instead of [object Object]', async () => {
    const api = kf.create({ baseURL });
    await assert.rejects(
      () => api('/error-nested'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 401);
        assert.equal(err.message, 'Invalid API key');
        return true;
      }
    );
  });

  it('15. Clears default Content-Type when uploading FormData', async () => {
    const api = kf.create({
      baseURL,
      headers: { 'Content-Type': 'application/json' },
    });
    const form = new FormData();
    form.append('file', 'hello.txt');
    const res = await api.post('/upload', form);
    assert.match(res.contentType, /multipart\/form-data/);
    assert.ok(res.size > 0);
  });

  it('16. Does not retry POST by default unless retryMethods includes POST', async () => {
    flakyPostCount = 0;
    const api = kf.create({ baseURL, retry: 2, retryDelay: 20 });

    await assert.rejects(
      () => api.post('/flaky-post', { order: 1 }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 503);
        return true;
      }
    );
    assert.equal(flakyPostCount, 1);

    flakyPostCount = 0;
    const res = await api.post('/flaky-post', { order: 1 }, { retryMethods: ['POST'] });
    assert.equal(res.recovered, true);
    assert.equal(res.tries, 3);
  });

  it('17. Preserves HTTP status and skips retry on invalid JSON with responseType: json', async () => {
    badJsonCount = 0;
    const api = kf.create({ baseURL, retry: 2, retryDelay: 20 });

    await assert.rejects(
      () => api('/bad-json', { responseType: 'json' }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 200);
        assert.match(err.message, /Failed to parse JSON response/);
        assert.ok(err.cause instanceof SyntaxError);
        return true;
      }
    );
    assert.equal(badJsonCount, 1);
  });

  it('18. Handles empty path, ?query with baseURL, and uppercase Content-Type', async () => {
    const api = kf.create({ baseURL });
    const res1 = await api('');
    assert.equal(res1.root, true);

    const res2 = await api('?page=9');
    assert.equal(res2.root, true);
    assert.equal(res2.page, '9');
  });

  it('19. Timeout while reading responseType: json body reports timeout (status 0) and retries', async () => {
    slowJsonCount = 0;
    const api = kf.create({ baseURL, timeout: 60, retry: 1, retryDelay: 10 });

    await assert.rejects(
      () => api('/slow-json-body', { responseType: 'json' }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.match(err.message, /Request timed out/);
        return true;
      }
    );
    assert.equal(slowJsonCount, 2);
  });

  it('20. Aborting during retryDelay stops immediately without another fetch attempt', async () => {
    flakyCount = 0;
    const api = kf.create({ baseURL });
    const ac = new AbortController();
    setTimeout(() => ac.abort(), 40);

    await assert.rejects(
      () => api('/flaky', { retry: 2, retryDelay: 300, signal: ac.signal }),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.equal(err.message, 'Request aborted');
        return true;
      }
    );
    assert.equal(flakyCount, 1);
  });

  it('21. Respects config.method mutated in onRequest and routes onRequest errors to onError', async () => {
    methodSwapCount = 0;
    const api = kf.create({
      baseURL,
      retry: 2,
      retryDelay: 10,
      async onRequest(config) {
        config.method = 'POST';
      },
    });

    await assert.rejects(
      () => api.get('/method-swap'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 503);
        return true;
      }
    );
    assert.equal(methodSwapCount, 1);

    let hookErr = null;
    const failingApi = kf.create({
      baseURL,
      async onRequest() {
        throw new Error('Token refresh failed');
      },
      onError(err) {
        hookErr = err;
      },
    });
    await assert.rejects(
      () => failingApi('/users'),
      (err) => {
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.equal(err.message, 'Token refresh failed');
        return true;
      }
    );
    assert.ok(hookErr instanceof kf.Error);
  });

  it('22. Retries 429 responses and honors Retry-After header', async () => {
    rateLimitCount = 0;
    const api = kf.create({ baseURL });
    const start = Date.now();
    const res = await api('/rate-limit', { retry: 1, retryDelay: 5 });
    const elapsed = Date.now() - start;

    assert.equal(res.ok, true);
    assert.equal(res.tries, 2);
    assert.ok(elapsed >= 45, `Expected Retry-After delay >= 45ms, got ${elapsed}ms`);
  });

  it('23. Supports timeout: 0 (disabled) and clears default JSON Content-Type for URLSearchParams', async () => {
    const api = kf.create({
      baseURL,
      timeout: 50,
      headers: { 'Content-Type': 'application/json' },
    });

    const slowRes = await api('/slow', { timeout: 0 });
    assert.equal(slowRes.ok, true);

    const formBody = new URLSearchParams({ a: '1', b: 'two' });
    const formRes = await api.post('/form', formBody);
    assert.match(formRes.contentType, /application\/x-www-form-urlencoded/);
    assert.equal(formRes.body, 'a=1&b=two');
  });
});
