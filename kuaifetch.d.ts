export class KuaiError<T = any> extends Error {
  name: 'KuaiError';
  /** HTTP 状态码（如 404、500）；断网、超时或手动取消时为 0 */
  status: number;
  /** 后端返回的原始错误数据（JSON 对象、纯文本或 null） */
  data: T | null;
  /** 服务器返回的原始响应头（断网/超时时为 null） */
  headers: Headers | null;
  /** 实际请求的完整 URL */
  url: string;

  constructor(
    message: string,
    options?: {
      status?: number;
      data?: T | null;
      headers?: Headers | null;
      url?: string;
    }
  );
}

export type KuaiResponseType = 'auto' | 'json' | 'text' | 'blob' | 'arrayBuffer' | 'raw';
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface KuaiRequestOptions extends Omit<RequestInit, 'body' | 'method'> {
  /** URL 查询参数，如 { page: 1 } -> ?page=1 */
  params?: QueryParams;
  /** 请求体：普通对象/数组自动转 JSON；FormData / Blob / 二进制 / 流原样放行 */
  body?: unknown;
  /** 超时时间（毫秒），传 0 表示不限制 */
  timeout?: number;
  /** 返回格式：默认 'auto'；下载文件用 'blob'；AI 流式或读响应头用 'raw' */
  responseType?: KuaiResponseType;
  /** 断网、超时、429 或 5xx 时的自动重试次数（默认 0） */
  retry?: number;
  /** 重试基础间隔毫秒数（默认 300） */
  retryDelay?: number;
}

export interface KuaiFetchDefaults {
  baseURL?: string;
  timeout?: number;
  headers?: HeadersInit;
  retry?: number;
  retryDelay?: number;
  onRequest?: (
    config: RequestInit & { headers: Headers },
    url: string
  ) => RequestInit | void | Promise<RequestInit | void>;
  onError?: (error: KuaiError) => void;
}

export interface KuaiFetchInstance {
  /** 直接调用，与原生 fetch 写法一致（默认 GET） */
  <T = any>(url: string | URL, options?: KuaiRequestOptions & { method?: string }): Promise<T>;
  request<T = any>(method: string, path: string | URL, options?: KuaiRequestOptions): Promise<T>;
  get<T = any>(url: string | URL, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  head(url: string | URL, options?: Omit<KuaiRequestOptions, 'body'>): Promise<Response>;
  delete<T = any>(url: string | URL, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** delete 的简写 */
  del<T = any>(url: string | URL, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  post<T = any>(url: string | URL, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  put<T = any>(url: string | URL, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  patch<T = any>(url: string | URL, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** 创建独立的配置实例 */
  create(defaults?: KuaiFetchDefaults): KuaiFetchInstance;
  /** 结构化错误类，用于 err instanceof kf.Error */
  Error: typeof KuaiError;
}

export function createKuaiFetch(defaults?: KuaiFetchDefaults): KuaiFetchInstance;
export const kf: KuaiFetchInstance;
export default kf;