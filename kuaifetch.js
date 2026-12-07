/**
 * 结构化错误类：完整保留状态码、后端报错体与响应头
 */
export class KuaiError extends Error {
  constructor(message, { status = 0, data = null, headers = null, url = '' } = {}) {
    super(message);
    this.name = 'KuaiError';
    this.status = status;
    this.data = data;
    this.headers = headers;
    this.url = url;
  }
}

/**
 * 创建独立的 KuaiFetch 实例（本身可直接调用，同时挂载快捷方法）
 */
export function createKuaiFetch(defaults = {}) {
  const {
    baseURL = '',
    timeout = 10000,
    headers: defaultHeaders = {},
    retry: defaultRetry = 0,
    retryDelay: defaultRetryDelay = 300,
    onRequest,
    onError,
  } = defaults;

  async function request(method, path, options = {}) {
    const {
      method: optMethod,
      params,
      body,
      headers,
      timeout: reqTimeout,
      responseType = 'auto',
      retry = defaultRetry,
      retryDelay = defaultRetryDelay,
      ...rest
    } = options;

    const finalMethod = (method || optMethod || 'GET').toUpperCase();
    const pathStr = String(path);

    // 1. 拼接 baseURL 与 URL 查询参数
    const rawUrl = /^https?:\/\//i.test(pathStr)
      ? pathStr
      : baseURL
        ? `${baseURL.replace(/\/+$/, '')}/${pathStr.replace(/^\/+/, '')}`
        : pathStr;

    const urlObj = new URL(rawUrl, globalThis.location?.href || 'http://localhost');
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) urlObj.searchParams.append(k, String(v));
      });
    }
    const finalUrl = urlObj.toString();

    // 2. 合并请求头 & 智能识别请求体（只转纯对象/数组，文件/二进制/流原样放行）
    const mergedHeaders = new Headers(defaultHeaders);
    if (headers) new Headers(headers).forEach((v, k) => mergedHeaders.set(k, v));

    let finalBody = body;
    const isJsonBody = body != null && (
      Array.isArray(body) ||
      Object.getPrototypeOf(body) === Object.prototype ||
      Object.getPrototypeOf(body) === null
    );
    if (isJsonBody) {
      if (!mergedHeaders.has('Content-Type')) mergedHeaders.set('Content-Type', 'application/json');
      finalBody = JSON.stringify(body);
    }

    // 3. 请求前钩子
    let config = { method: finalMethod, headers: mergedHeaders, body: finalBody, ...rest };
    if (onRequest) config = (await onRequest(config, finalUrl)) || config;

    const userSignal = config.signal;
    const ms = reqTimeout ?? timeout;

    // 4. 带超时熔断 + 弱网自动重试的执行引擎
    for (let attempt = 0; attempt <= retry; attempt++) {
      const controller = new AbortController();
      let timedOut = false;
      let keepSignalAlive = false;
      const timer = ms > 0 ? setTimeout(() => { timedOut = true; controller.abort(); }, ms) : null;
      const onUserAbort = () => controller.abort();

      if (userSignal) {
        if (userSignal.aborted) controller.abort();
        else userSignal.addEventListener('abort', onUserAbort, { once: true });
      }

      try {
        const res = await fetch(finalUrl, { ...config, signal: controller.signal });

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          let errData = errText || null;
          if (errText && res.headers.get('content-type')?.includes('json')) {
            try { errData = JSON.parse(errText); } catch { /* 保留原始文本 */ }
          }
          const msg = (errData && typeof errData === 'object' && (errData.message || errData.error))
            || `HTTP ${res.status} ${res.statusText}`;
          throw new KuaiError(msg, { status: res.status, data: errData, headers: res.headers, url: finalUrl });
        }

        // 5. 全格式按需拆箱
        if (responseType === 'raw') {
          keepSignalAlive = true;
          return res;
        }
        if (res.status === 204 || finalMethod === 'HEAD') return null;
        if (responseType === 'blob') return await res.blob();
        if (responseType === 'arrayBuffer') return await res.arrayBuffer();
        if (responseType === 'text') return await res.text();
        if (responseType === 'json') return await res.json();

        const text = await res.text();
        if (!text) return null;
        if (res.headers.get('content-type')?.includes('json')) {
          try { return JSON.parse(text); } catch { return text; }
        }
        return text;
      } catch (err) {
        const isManualAbort = Boolean(userSignal?.aborted);
        const kuaiErr = err instanceof KuaiError
          ? err
          : new KuaiError(
              timedOut ? `请求超时 (${ms}ms)` : isManualAbort ? '请求已取消' : err.message,
              { status: 0, url: finalUrl }
            );

        const canRetry = !isManualAbort
          && attempt < retry
          && (kuaiErr.status === 0 || kuaiErr.status === 429 || kuaiErr.status >= 500);

        if (canRetry) {
          await new Promise(r => setTimeout(r, retryDelay * (attempt + 1)));
          continue;
        }
        onError?.(kuaiErr);
        throw kuaiErr;
      } finally {
        if (timer) clearTimeout(timer);
        if (!keepSignalAlive) userSignal?.removeEventListener('abort', onUserAbort);
      }
    }
  }

  // 让实例本身可直接像 fetch 一样调用：kf(url, opts)
  const instance = (path, opts = {}) => request(opts.method, path, opts);

  return Object.assign(instance, {
    request,
    get: (url, opts) => request('GET', url, opts),
    head: (url, opts) => request('HEAD', url, { responseType: 'raw', ...opts }),
    delete: (url, opts) => request('DELETE', url, opts),
    del: (url, opts) => request('DELETE', url, opts),
    post: (url, body, opts) => request('POST', url, { ...opts, body }),
    put: (url, body, opts) => request('PUT', url, { ...opts, body }),
    patch: (url, body, opts) => request('PATCH', url, { ...opts, body }),
    create: (opts) => createKuaiFetch(opts),
    Error: KuaiError,
  });
}

export const kf = createKuaiFetch();
export default kf;