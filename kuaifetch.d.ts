/**
 * KuaiFetch 结构化错误对象
 * 当网络中断、请求超时，或后端返回非 2xx 状态码（如 400 / 401 / 404 / 500）时抛出
 */
export class KuaiError<T = any> extends Error {
  /** 固定为 'KuaiError' */
  name: 'KuaiError';
  /** HTTP 状态码（如 404、500）；网络断开、超时或手动取消时为 0 */
  status: number;
  /** 后端返回的原始错误数据（JSON 对象、纯文本或 null） */
  data: T | null;
  /** 实际请求的完整 URL */
  url: string;

  constructor(
    message: string,
    options?: {
      status?: number;
      data?: T | null;
      url?: string;
    }
  );
}

/** URL 查询参数（值为 null 或 undefined 的字段会被自动忽略） */
export type QueryParams = Record<string, string | number | boolean | null | undefined>;

/** 单次请求的额外配置项（兼容原生 fetch 的所有选项） */
export interface KuaiRequestOptions extends Omit<RequestInit, 'body' | 'method'> {
  /** 自动拼接到 URL 末尾的查询参数，如 { page: 1 } -> ?page=1 */
  params?: QueryParams;
  /** 请求体：传普通对象会自动转 JSON；传 FormData / Blob / 字符串会原样发送 */
  body?: unknown;
  /** 单次请求超时时间（毫秒），传 0 表示不限制 */
  timeout?: number;
}

/** 创建独立实例时的全局默认配置 */
export interface KuaiFetchDefaults {
  /** 统一的接口前缀，例如 'http://localhost:3000/api' */
  baseURL?: string;
  /** 全局默认超时时间（毫秒），默认 10000（10 秒） */
  timeout?: number;
  /** 所有请求默认携带的请求头 */
  headers?: HeadersInit;
  /** 请求发出前的拦截钩子（常用于统一注入登录 Token） */
  onRequest?: (
    config: RequestInit & { headers: Headers },
    url: string
  ) => RequestInit | void | Promise<RequestInit | void>;
  /** 请求出错时的全局回调（常用于统一弹窗报错或处理 401 登录过期） */
  onError?: (error: KuaiError) => void;
}

/** KuaiFetch 客户端实例 */
export interface KuaiFetchInstance {
  /** 底层通用请求方法 */
  request<T = any>(method: string, path: string, options?: KuaiRequestOptions): Promise<T>;
  /** 发起 GET 请求（拉取数据） */
  get<T = any>(url: string, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** 发起 DELETE 请求（删除数据） */
  delete<T = any>(url: string, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** 发起 POST 请求（提交 / 新增数据） */
  post<T = any>(url: string, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** 发起 PUT 请求（全量更新数据） */
  put<T = any>(url: string, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
  /** 发起 PATCH 请求（局部更新数据） */
  patch<T = any>(url: string, body?: unknown, options?: Omit<KuaiRequestOptions, 'body'>): Promise<T>;
}

/** 创建一个独立的 KuaiFetch 实例（支持按不同后端服务隔离配置） */
export function createKuaiFetch(defaults?: KuaiFetchDefaults): KuaiFetchInstance;

/** 开箱即用的默认全局实例 */
export const kf: KuaiFetchInstance;