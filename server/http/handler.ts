import {
  createError,
  defineEventHandler,
  getQuery,
  getRequestHeader,
  getRouterParam,
  readBody,
  setResponseHeader,
  setResponseStatus,
  type EventHandlerRequest,
  type H3Event,
} from 'h3'
import { ZodError, type z } from 'zod'
import { idSchema, type ErrorCode, type Problem } from '#shared/schemas'
import { AppError } from '../domain/errors'
import type { IfMatch } from '../domain/service'

const TITLES: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  409: 'Conflict',
  412: 'Precondition Failed',
  415: 'Unsupported Media Type',
  428: 'Precondition Required',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}

/** Wraps an API handler so every error becomes an RFC 9457 problem. */
export function defineApiHandler<T>(handler: (event: H3Event<EventHandlerRequest>) => T | Promise<T>) {
  return defineEventHandler(async (event) => {
    try {
      return await handler(event)
    }
    catch (error) {
      return sendProblem(event, error)
    }
  })
}

export function sendProblem(event: H3Event, error: unknown): string {
  const problem = toProblem(error)
  if (problem.status >= 500) console.error('[api]', event.method, event.path, error)
  setResponseStatus(event, problem.status)
  setResponseHeader(event, 'content-type', 'application/problem+json')
  return JSON.stringify(problem)
}

function toProblem(error: unknown): Problem {
  if (error instanceof AppError) return problem(error.status, error.code, error.message, error.extra)
  if (error instanceof ZodError) {
    return problem(400, 'validation_failed', 'Invalid request data', {
      issues: error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message })),
    })
  }
  const status = (error as { statusCode?: number }).statusCode
  if (status === 400) return problem(400, 'validation_failed', 'Malformed request body')
  return problem(500, 'internal_error', 'Unexpected error')
}

export function problem(status: number, code: ErrorCode, detail: string, extra: Record<string, unknown> = {}): Problem {
  return { type: 'about:blank', status, title: TITLES[status] ?? 'Error', code, detail, ...extra }
}

/** Reads and validates the JSON body. */
export async function parseBody<S extends z.ZodType>(event: H3Event, schema: S): Promise<z.output<S>> {
  const body = await readBody(event).catch(() => {
    throw createError({ statusCode: 400 })
  })
  return schema.parse(body ?? {})
}

export function parseQuery<S extends z.ZodType>(event: H3Event, schema: S): z.output<S> {
  return schema.parse(getQuery(event))
}

/** The `id` route parameter; anything that is not a valid id cannot exist. */
export function routeId(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? ''
  if (!idSchema.safeParse(id).success) throw new AppError(404, 'not_found', 'Resource not found')
  return id
}

/** Parses `If-Match`: a quoted version (weak or strong), `*`, or nothing. */
export function readIfMatch(event: H3Event): IfMatch {
  const header = getRequestHeader(event, 'if-match')?.trim()
  if (!header) return undefined
  if (header === '*') return '*'
  const match = /^(?:W\/)?"(\d+)"$/.exec(header)
  return match ? Number(match[1]) : Number.NaN
}

/** Sets the `ETag` of a versioned entity and returns it. */
export function withEtag<T extends { version: number }>(event: H3Event, entity: T): T {
  setResponseHeader(event, 'etag', `"${entity.version}"`)
  return entity
}

export function created<T>(event: H3Event, location: string, body: T): T {
  setResponseStatus(event, 201)
  setResponseHeader(event, 'location', location)
  return body
}

export function noContent(event: H3Event): null {
  setResponseStatus(event, 204)
  return null
}
