/** Response parsing mode */
export type KuaiResponseType = 'auto' | 'json' | 'text' | 'blob' | 'arrayBuffer' | 'raw';

/** URL query parameters (null and undefined values are skipped) */
export type KuaiParams = Record<string, string | number | boolean | null | undefined>;

/** Serializable JSON body or native fetch BodyInit */
export type KuaiBody = BodyInit | Record<string, any> | any[] | null | undefined;

/** Options for constructing a KuaiError */
export interface KuaiErrorOptions<T = any> {
  /** HTTP status code (0 for network errors, timeouts, or manual aborts) */
  status?: number;
  /** Parsed error payload returned by the server (JSON if possible, otherwise raw text) */
  data?: T;
  /** Response headers */
  headers?: Headers | null;
  /** Final resolved request URL */
  url?: string;
  /** Underlying original error */
  cause?: unknown;
}

/**
 * Structured HTTP error preserving status code, parsed payload, response headers, and cause.
 */
export declare class KuaiError<T = any> extends Error {
  readonly name: 'KuaiError';
  /** HTTP status code (0 for network errors, timeouts, or manual aborts) */
  readonly status: number;
  /** Parsed error payload returned by the server */
  readonly data: T;
  /** Response headers */
  readonly headers: Headers | null;
  /** Final resolved request URL */
  readonly url: string;

  constructor(message: string, options?: KuaiErrorOptions<T>);
}

/** Request configuration passed to the onRequest hook */
export interface KuaiRequestConfig extends RequestInit {
  method: string;
  headers: Headers;
}

/** Per-request options (compatible with all native fetch RequestInit options) */
export interface KuaiRequestOptions extends Omit<RequestInit, 'body'> {
  /** Query parameters automatically appended to the URL */
  params?: KuaiParams;
  /** Request body: plain objects/arrays are JSON-stringified; FormData/URLSearchParams/Blob/strings pass through */
  body?: KuaiBody;
  /** Timeout in milliseconds; 0 disables timeout (default: 10000) */
  timeout?: number;
  /** Response parsing mode (default: 'auto') */
  responseType?: KuaiResponseType;
  /** Number of retries on network errors, timeouts, 429, or 5xx (default: 0) */
  retry?: number;
  /** Base retry delay in milliseconds, scaling linearly per attempt unless Retry-After is present (default: 300) */
  retryDelay?: number;
  /** HTTP methods allowed to retry automatically (default: ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']) */
  retryMethods?: string[];
}

/** Default options for creating an isolated KuaiFetch instance */
export interface KuaiDefaults {
  /** Base URL prepended to relative paths, e.g. 'https://api.example.com' */
  baseURL?: string;
  /** Default timeout in milliseconds; 0 disables timeout (default: 10000) */
  timeout?: number;
  /** Default request headers */
  headers?: HeadersInit;
  /** Default retry count (default: 0) */
  retry?: number;
  /** Default base retry delay in milliseconds (default: 300) */
  retryDelay?: number;
  /** Default HTTP methods allowed to retry (default: ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']) */
  retryMethods?: string[];
  /** Hook executed before sending a request (e.g. inject auth tokens) */
  onRequest?: (
      config: KuaiRequestConfig,
      url: string
  ) => KuaiRequestConfig | void | Promise<KuaiRequestConfig | void>;
  /** Global error hook executed when a request ultimately fails */
  onError?: (error: KuaiError) => void;
}

/** KuaiFetch instance (callable directly or via HTTP method shortcuts) */
export interface KuaiFetchInstance {
  /** Send a request and return the raw Response (ideal for streaming) */
  (path: string, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  /** Send a request and return a Blob */
  (path: string, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  /** Send a request and return an ArrayBuffer */
  (path: string, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  /** Send a request and return plain text */
  (path: string, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  /** Call directly like native fetch (defaults to GET with automatic JSON/text parsing) */
      <T = any>(path: string, opts?: KuaiRequestOptions): Promise<T>;

  /** Low-level generic request method */
  request(method: string | undefined, path: string, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  request(method: string | undefined, path: string, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  request(method: string | undefined, path: string, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  request(method: string | undefined, path: string, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  request<T = any>(method: string | undefined, path: string, opts?: KuaiRequestOptions): Promise<T>;

  /** Send a GET request */
  get(url: string, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  get(url: string, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  get(url: string, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  get(url: string, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  get<T = any>(url: string, opts?: KuaiRequestOptions): Promise<T>;

  /** Send a HEAD request (defaults to responseType: 'raw' to inspect headers; other modes return null) */
  head(url: string, opts: KuaiRequestOptions & { responseType: Exclude<KuaiResponseType, 'raw'> }): Promise<null>;
  head(url: string, opts?: KuaiRequestOptions): Promise<Response>;

  /** Send a DELETE request */
  delete(url: string, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  delete(url: string, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  delete(url: string, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  delete(url: string, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  delete<T = any>(url: string, opts?: KuaiRequestOptions): Promise<T>;

  /** Shorthand alias for delete() */
  del(url: string, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  del(url: string, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  del(url: string, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  del(url: string, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  del<T = any>(url: string, opts?: KuaiRequestOptions): Promise<T>;

  /** Send a POST request */
  post(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  post(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  post(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  post(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  post<T = any>(url: string, body?: KuaiBody, opts?: KuaiRequestOptions): Promise<T>;

  /** Send a PUT request */
  put(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  put(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  put(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  put(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  put<T = any>(url: string, body?: KuaiBody, opts?: KuaiRequestOptions): Promise<T>;

  /** Send a PATCH request */
  patch(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'raw' }): Promise<Response>;
  patch(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'blob' }): Promise<Blob>;
  patch(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'arrayBuffer' }): Promise<ArrayBuffer>;
  patch(url: string, body: KuaiBody, opts: KuaiRequestOptions & { responseType: 'text' }): Promise<string>;
  patch<T = any>(url: string, body?: KuaiBody, opts?: KuaiRequestOptions): Promise<T>;

  /** Create an isolated KuaiFetch instance with custom defaults */
  create(defaults?: KuaiDefaults): KuaiFetchInstance;

  /** Structured error class reference for `err instanceof kf.Error` */
  Error: typeof KuaiError;
}

/** Create an isolated KuaiFetch instance */
export declare function createKuaiFetch(defaults?: KuaiDefaults): KuaiFetchInstance;

/** Default global KuaiFetch instance */
export declare const kf: KuaiFetchInstance;
export default kf;