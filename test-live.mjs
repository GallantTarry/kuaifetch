import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import kf from './kuaifetch.js';

describe('🌐 KuaiFetch live integration tests', () => {
  it('1. [JSONPlaceholder] GET fetches a live user record', async () => {
    const user = await kf('https://jsonplaceholder.typicode.com/users/1');
    console.log('   👉 User:', user.name, '|', user.email);
    assert.equal(user.id, 1);
    assert.ok(user.name);
  });

  it('2. [JSONPlaceholder] POST creates a post and returns an ID', async () => {
    const receipt = await kf.post('https://jsonplaceholder.typicode.com/posts', {
      title: 'KuaiFetch Live Test',
      body: 'Hello Real Server!',
      userId: 1,
    });
    console.log('   👉 Created ID:', receipt.id);
    assert.equal(receipt.title, 'KuaiFetch Live Test');
    assert.ok(receipt.id);
  });

  it('3. [JSONPlaceholder] DELETE sends a deletion request', async () => {
    await kf.del('https://jsonplaceholder.typicode.com/posts/1');
    console.log('   👉 DELETE request delivered');
  });

  it('4. [JSONPlaceholder] Captures 404 as structured kf.Error', async () => {
    await assert.rejects(
        () => kf('https://jsonplaceholder.typicode.com/users/999999'),
        (err) => {
          console.log(`   👉 Caught 404: status=${err.status}, msg=${err.message}`);
          assert.ok(err instanceof kf.Error);
          assert.equal(err.status, 404);
          return true;
        }
    );
  });

  it('5. [GitHub API] GET fetches plain text quote', async () => {
    const quote = await kf('https://api.github.com/zen', {
      headers: { 'User-Agent': 'KuaiFetch-Test' },
    });
    console.log('   👉 GitHub Zen:', quote);
    assert.equal(typeof quote, 'string');
    assert.ok(quote.length > 0);
  });

  it('6. [HTTPBin] Downloads a PNG binary and verifies magic header', async () => {
    const buf = await kf('https://httpbin.org/image/png', {
      responseType: 'arrayBuffer',
      timeout: 15000,
      retry: 2,
    });
    const header = [...new Uint8Array(buf).slice(0, 4)];
    console.log(`   👉 Downloaded PNG (${buf.byteLength} bytes), header:`, header);
    assert.deepEqual(header, [0x89, 0x50, 0x4e, 0x47]);
  });

  it('7. [HTTPBin] Reads chunked streaming response', async () => {
    const res = await kf('https://httpbin.org/stream/3', {
      responseType: 'raw',
      timeout: 15000,
      retry: 2,
    });
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let chunks = 0;
    let text = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks += 1;
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();

    const lines = text.trim().split('\n');
    console.log(`   👉 Stream done: ${chunks} chunks,${lines.length} JSON lines`);
    assert.equal(lines.length, 3);
  });

  it('8. [HTTPBin] Aborts slow endpoint on timeout', async () => {
    await assert.rejects(
        () => kf('https://httpbin.org/delay/5', { timeout: 1500 }),
        (err) => {
          console.log('   👉 Timeout caught:', err.message);
          assert.ok(err instanceof kf.Error);
          assert.equal(err.status, 0);
          assert.match(err.message, /Request timed out/);
          return true;
        }
    );
  });
});