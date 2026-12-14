export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

let onUnauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorizedHandler = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  if (res.status === 401 && token && onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiError(`Request failed (${res.status})`, res.status);
    }
    throw new Error('Server returned an unexpected response. Please try again.');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const body = data && typeof data === 'object' ? (data as { error?: unknown; code?: unknown }) : null;
    const message = body && typeof body.error === 'string' ? body.error : `Request failed (${res.status})`;
    const code = body && typeof body.code === 'string' ? body.code : undefined;
    throw new ApiError(message, res.status, code);
  }
  if (data === null) {
    throw new Error('Invalid JSON response from server.');
  }
  return data as T;
}
