/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export class ApiError extends Error {
  code: string;
  status: number;
  fields?: Record<string, string[]>;

  constructor(status: number, code: string, message: string, fields?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, headers, ...rest } = options;
  const method = (rest.method ?? (json !== undefined ? 'POST' : 'GET')).toUpperCase();
  const mergedHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };

  if (method !== 'GET' && method !== 'HEAD') {
    mergedHeaders['X-Requested-With'] = 'XMLHttpRequest';
  }
  if (json !== undefined) {
    mergedHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(path.startsWith('/') ? path : `/api/v1/${path}`, {
    ...rest,
    method,
    credentials: 'include',
    headers: mergedHeaders,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });

  const ct = res.headers.get('content-type') ?? '';
  const data = ct.includes('application/json') ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    const err = data?.error ?? { code: 'HTTP_ERROR', message: res.statusText || 'Request failed' };
    throw new ApiError(res.status, err.code, err.message, err.fields);
  }

  return data as T;
}
