import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import kf from './kuaifetch.js';

describe('🌐 KuaiFetch 真实公网服务器实测', () => {
  it('1. [JSONPlaceholder] GET 真实拉取一条用户数据', async () => {
    const user = await kf('https://jsonplaceholder.typicode.com/users/1');
    console.log('   👉 远方服务器返回用户:', user.name, '|', user.email);
    assert.equal(user.id, 1);
    assert.ok(user.name);
  });

  it('2. [JSONPlaceholder] POST 真实提交一条新文章并拿到回执 ID', async () => {
    const receipt = await kf.post('https://jsonplaceholder.typicode.com/posts', {
      title: '来自 KuaiFetch 的实测',
      body: 'Hello Real Server!',
      userId: 1,
    });
    console.log('   👉 远方服务器分配的新 ID:', receipt.id);
    assert.equal(receipt.title, '来自 KuaiFetch 的实测');
    assert.ok(receipt.id);
  });

  it('3. [JSONPlaceholder] DELETE 真实发送删除请求', async () => {
    await kf.del('https://jsonplaceholder.typicode.com/posts/1');
    console.log('   👉 删除请求已成功送达远方服务器');
  });

  it('4. [JSONPlaceholder] 访问不存在的地址，精准捕获 404 kf.Error', async () => {
    await assert.rejects(
      () => kf('https://jsonplaceholder.typicode.com/users/999999'),
      (err) => {
        console.log(`   👉 成功拦截真实报错: status=${err.status}, msg=${err.message}`);
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 404);
        return true;
      }
    );
  });

  it('5. [GitHub API] GET 真实拉取纯文本格言', async () => {
    const quote = await kf('https://api.github.com/zen', {
      headers: { 'User-Agent': 'KuaiFetch-Test' },
    });
    console.log('   👉 GitHub 服务器返回格言:', quote);
    assert.equal(typeof quote, 'string');
    assert.ok(quote.length > 0);
  });

  it('6. [HTTPBin] 真实下载一张 PNG 二进制图片并校验文件头', async () => {
    const buf = await kf('https://httpbin.org/image/png', {
      responseType: 'arrayBuffer',
      timeout: 15000,
      retry: 2,
    });
    const header = [...new Uint8Array(buf).slice(0, 4)];
    console.log(`   👉 成功下载真实 PNG 图片，大小: ${buf.byteLength} 字节，文件头:`, header);
    // 所有合法 PNG 文件的前 4 个字节固定为 [137, 80, 78, 71]
    assert.deepEqual(header, [0x89, 0x50, 0x4e, 0x47]);
  });

  it('7. [HTTPBin] 真实流式逐块读取数据（模拟 AI 打字机）', async () => {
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

    const lines = text.trim().split('\n');
    console.log(`   👉 流式接收完毕，共收到 ${chunks} 个数据块、${lines.length} 行 JSON`);
    assert.equal(lines.length, 3);
  });

  it('8. [HTTPBin] 真实慢接口超时熔断（服务器 5 秒才回，1.5 秒强制掐断）', async () => {
    await assert.rejects(
      () => kf('https://httpbin.org/delay/5', { timeout: 1500 }),
      (err) => {
        console.log('   👉 真实超时拦截成功:', err.message);
        assert.ok(err instanceof kf.Error);
        assert.equal(err.status, 0);
        assert.match(err.message, /请求超时/);
        return true;
      }
    );
  });
});