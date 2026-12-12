const DEFAULT_RETRY_METHODS = ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'];
const MAX_RETRY_AFTER_MS = 30000;

/**
 * Structured HTTP error preserving status code, parsed payload, response headers, and cause.
 */
export class KuaiError extends Error {
  constructor(message, { status = 0, data = null, headers = null, url = '', cause } = {}) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'KuaiError';
    this.status = status;
    this.data = data;
    this.headers = headers;
    this.url = url;
  }
}

/**
 * Parse Retry-After header (seconds or HTTP-date) into milliseconds, capped at MAX_RETRY_AFTER_MS.
 */
function parseRetryAfter(headers) {
  const value = headers?.get('retry-after')?.trim();
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const dateMs = Date.parse(value) - Date.now();
  if (Number.isFinite(dateMs) && dateMs > 0) {
    return Math.min(dateMs, MAX_RETRY_AFTER_MS);
  }
  return null;
}

/**
 * Create an isolated KuaiFetch instance (callable directly, with HTTP method shortcuts attached).
 */
export function createKuaiFetch(defaults = {}) {
  const {
    baseURL = '',
    timeout = 10000,
    headers: defaultHeaders = {},
    retry: defaultRetry = 0,
    retryDelay: defaultRetryDelay = 300,
    retryMethods: defaultRetryMethods = DEFAULT_RETRY_METHODS,
    onRequest,
    onError,
  } = defaults;

  async function request(method, path = '', options = {}) {
    const {
      method: optMethod,
      params,
      body,
      headers,
      timeout: reqTimeout,
      responseType = 'auto',
      retry = defaultRetry,
      retryDelay = defaultRetryDelay,
      retryMethods = defaultRetryMethods,
      ...rest
    } = options;

    const initialMethod = (method || optMethod || 'GET').toUpperCase();
    const pathStr = String(path);

    // 1. Resolve baseURL and append query params
    const cleanBase = baseURL.replace(/\/+$/, '');
    const rawUrl = /^(?:https?:)?\/\//i.test(pathStr)
      ? pathStr
      : baseURL
        ? (!pathStr
            ? cleanBase
            : /^[?#]/.test(pathStr)
              ? `${cleanBase}${pathStr}`
              : `${cleanBase}/${pathStr.replace(/^\/+/, '')}`)
        : pathStr;

    const urlObj = new URL(rawUrl, globalThis.location?.href || 'http://localhost');
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null) urlObj.searchParams.append(k, String(v));
      });
    }
    const finalUrl = urlObj.toString();

    // 2. Merge headers & serialize plain objects/arrays to JSON (pass FormData/binary through)
    const mergedHeaders = new Headers(defaultHeaders);
    const explicitHeaders = headers ? new Headers(headers) : null;
    if (explicitHeaders) explicitHeaders.forEach((v, k) => mergedHeaders.set(k, v));

    let finalBody = body;
    const isJsonBody = body != null && (
      Array.isArray(body) ||
      Object.getPrototypeOf(body) === Object.prototype ||
      Object.getPrototypeOf(body) === null
    );
    const isAutoContentTypeBody =
      (typeof FormData !== 'undefined' && body instanceof FormData) ||
      (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
      (typeof Blob !== 'undefined' && body instanceof Blob && Boolean(body.type));

    if (isJsonBody) {
      if (!mergedHeaders.has('Content-Type')) mergedHeaders.set('Content-Type', 'application/json');
      finalBody = JSON.stringify(body);
    } else if (isAutoContentTypeBody && !explicitHeaders?.has('Content-Type')) {
      mergedHeaders.delete('Content-Type');
    }

    // 3. Before-request hook
    let config = { method: initialMethod, headers: mergedHeaders, body: finalBody, ...rest };
    if (onRequest) {
      try {
        config = (await onRequest(config, finalUrl)) || config;
      } catch (err) {
        const kuaiErr = err instanceof KuaiError
          ? err
          : new KuaiError(err?.message || 'onRequest hook failed', { status: 0, url: finalUrl, cause: err });
        onError?.(kuaiErr);
        throw kuaiErr;
      }
    }

    const finalMethod = String(config.method || initialMethod).toUpperCase();
    config = { ...config, method: finalMethod };

    const userSignal = config.signal;
    const ms = reqTimeout ?? timeout;
    const retryMethodSet = new Set(retryMethods.map((m) => String(m).toUpperCase()));

    // 4. Execution engine with timeout circuit-breaker & retry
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
        const isJsonRes = /json/i.test(res.headers.get('content-type') || '');

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          let errData = errText || null;
          if (errText && isJsonRes) {
            try { errData = JSON.parse(errText); } catch { /* keep raw text */ }
          }
          const rawMsg = errData && typeof errData === 'object'
            ? (typeof errData.message === 'string' && errData.message)
              || (typeof errData.error === 'string' && errData.error)
              || (typeof errData.error?.message === 'string' && errData.error.message)
            : '';
          const msg = rawMsg || `HTTP ${res.status} ${res.statusText}`.trim();
          throw new KuaiError(msg, { status: res.status, data: errData, headers: res.headers, url: finalUrl });
        }

        // 5. Response parsing by requested responseType
        if (responseType === 'raw') {
          if (finalMethod !== 'HEAD' && res.body) keepSignalAlive = true;
          return res;
        }
        if (res.status === 204 || finalMethod === 'HEAD') return null;
        if (responseType === 'blob') return await res.blob();
        if (responseType === 'arrayBuffer') return await res.arrayBuffer();
        if (responseType === 'text') return await res.text();
        if (responseType === 'json') {
          try {
            return await res.json();
          } catch (parseErr) {
            if (!(parseErr instanceof SyntaxError)) throw parseErr;
            throw new KuaiError(`Failed to parse JSON response: ${parseErr.message}`, {
              status: res.status,
              headers: res.headers,
              url: finalUrl,
              cause: parseErr,
            });
          }
        }

        const text = await res.text();
        if (!text) return null;
        if (isJsonRes) {
          try { return JSON.parse(text); } catch { return text; }
        }
        return text;
      } catch (err) {
        const isManualAbort = Boolean(userSignal?.aborted);
        const isParseError = err instanceof SyntaxError
          || (err instanceof KuaiError && err.cause instanceof SyntaxError);
        const kuaiErr = err instanceof KuaiError
          ? err
          : new KuaiError(
              timedOut ? `Request timed out (${ms}ms)` : isManualAbort ? 'Request aborted' : (err?.message || String(err)),
              { status: 0, url: finalUrl, cause: err }
            );

        const canRetry = !isManualAbort
          && !isParseError
          && retryMethodSet.has(finalMethod)
          && attempt < retry
          && (kuaiErr.status === 0 || kuaiErr.status === 429 || kuaiErr.status >= 500);

        if (canRetry) {
          const delay = parseRetryAfter(kuaiErr.headers) ?? (retryDelay * (attempt + 1));
          await new Promise((resolve) => {
            const t = setTimeout(() => {
              userSignal?.removeEventListener('abort', onAbort);
              resolve();
            }, delay);
            const onAbort = () => { clearTimeout(t); resolve(); };
            userSignal?.addEventListener('abort', onAbort, { once: true });
          });
          if (userSignal?.aborted) {
            const abortErr = new KuaiError('Request aborted', {
              status: 0,
              url: finalUrl,
              cause: userSignal.reason,
            });
            onError?.(abortErr);
            throw abortErr;
          }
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

  // Allow calling the instance directly like native fetch: kf(url, opts)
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
