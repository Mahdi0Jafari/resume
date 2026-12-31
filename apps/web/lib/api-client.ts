export const API = '/api/v1'

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string
  ) {
    super(code)
  }
}

/** Same-origin JSON call. Network trouble becomes status 0. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init
  let res: Response
  try {
    res = await fetch(API + path, {
      ...rest,
      cache: 'no-store',
      headers: { ...(json === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: json === undefined ? undefined : JSON.stringify(json),
    })
  } catch {
    throw new ApiError(0, 'offline')
  }
  if (!res.ok) {
    const detail = await res.json().then((d) => d?.detail, () => null)
    throw new ApiError(res.status, typeof detail === 'string' ? detail : 'failed')
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

export type Message = { sender: 'visitor' | 'owner'; body: string; created_at: string }
