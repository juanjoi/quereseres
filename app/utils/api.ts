import type { ErrorCode, Problem } from '#shared/schemas'

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Version sent as `If-Match` for optimistic concurrency. */
  version?: number
  /** Lets the request finish after the page closes, as for a pending deletion. */
  keepalive?: boolean
}

/** Error returned by the API, or a network failure (`status` 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'network_error',
    readonly problem?: Problem,
  ) {
    super(problem?.detail ?? code)
    this.name = 'ApiError'
  }
}

/** Calls the API. Data changes always go as JSON, as the server requires (RNF-42). */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { accept: 'application/json' }
  if (method !== 'GET') headers['content-type'] = 'application/json'
  if (options.version !== undefined) headers['if-match'] = `"${options.version}"`

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      body: options.body === undefined ? (method === 'GET' ? undefined : '{}') : JSON.stringify(options.body),
      keepalive: options.keepalive,
    })
  }
  catch {
    throw new ApiError(0, 'network_error')
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  const data = text ? JSON.parse(text) : undefined
  if (!response.ok) {
    const problem = data as Problem | undefined
    throw new ApiError(response.status, problem?.code ?? 'internal_error', problem)
  }
  return data as T
}
