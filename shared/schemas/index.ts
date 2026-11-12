import { z } from 'zod'

/**
 * Zod schemas are the single definition of every entity: types, client-side
 * validation and server-side validation all come from here.
 */

export const LIMITS = {
  boardTitle: 100,
  taskTitle: 200,
  labelName: 30,
  personName: 40,
  idsPerTask: 20,
} as const

export const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'] as const
export const statusSchema = z.enum(STATUSES)
export type Status = z.infer<typeof statusSchema>

/** Fixed palette, readable in light and dark mode. */
export const COLORS = ['red', 'orange', 'amber', 'green', 'teal', 'blue', 'indigo', 'purple', 'pink', 'gray'] as const
export const colorSchema = z.enum(COLORS)
export type Color = z.infer<typeof colorSchema>

export const idSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid id')
export const dateSchema = z.iso.datetime()

const text = (max: number) => z.string().trim().min(1).max(max)
const idList = z.array(idSchema).max(LIMITS.idsPerTask).transform(ids => [...new Set(ids)])

// Entities

export const boardSchema = z.object({
  id: idSchema,
  title: text(LIMITS.boardTitle),
  createdAt: dateSchema,
  updatedAt: dateSchema,
  archivedAt: dateSchema.nullable(),
  version: z.number().int().positive(),
})
export type Board = z.infer<typeof boardSchema>

export const taskSchema = z.object({
  id: idSchema,
  boardId: idSchema,
  title: text(LIMITS.taskTitle),
  status: statusSchema,
  position: z.number().finite(),
  labelIds: z.array(idSchema),
  personIds: z.array(idSchema),
  createdAt: dateSchema,
  updatedAt: dateSchema,
  statusChangedAt: dateSchema,
  deletedAt: dateSchema.nullable(),
  version: z.number().int().positive(),
})
export type Task = z.infer<typeof taskSchema>

export const labelSchema = z.object({
  id: idSchema,
  name: text(LIMITS.labelName),
  color: colorSchema,
})
export type Label = z.infer<typeof labelSchema>

export const personSchema = z.object({
  id: idSchema,
  name: text(LIMITS.personName),
  color: colorSchema,
})
export type Person = z.infer<typeof personSchema>

export const EVENT_TYPES = ['created', 'moved', 'edited', 'deleted', 'restored'] as const
export const eventTypeSchema = z.enum(EVENT_TYPES)
export type EventType = z.infer<typeof eventTypeSchema>

const change = <T extends z.ZodType>(value: T) => z.object({ from: value, to: value })

/** Edited fields with previous and new value. Labels and people are stored by name. */
export const taskChangesSchema = z.object({
  title: change(z.string()).optional(),
  labels: change(z.array(z.string())).optional(),
  people: change(z.array(z.string())).optional(),
})
export type TaskChanges = z.infer<typeof taskChangesSchema>

export const taskEventSchema = z.object({
  id: idSchema,
  taskId: idSchema,
  type: eventTypeSchema,
  occurredAt: dateSchema,
  from: statusSchema.nullable().optional(),
  to: statusSchema.nullable().optional(),
  changes: taskChangesSchema.nullable().optional(),
  actor: z.string().nullable().optional(),
})
export type TaskEvent = z.infer<typeof taskEventSchema>

export const SCHEMA_VERSION = 1

export const dataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  boards: z.array(boardSchema),
  tasks: z.array(taskSchema),
  labels: z.array(labelSchema),
  people: z.array(personSchema),
  events: z.array(taskEventSchema),
})
export type Data = z.infer<typeof dataSchema>

// API inputs

export const boardCreateSchema = z.object({
  title: text(LIMITS.boardTitle),
})
export type BoardCreate = z.infer<typeof boardCreateSchema>

export const boardUpdateSchema = z.object({
  title: text(LIMITS.boardTitle).optional(),
  archived: z.boolean().optional(),
})
export type BoardUpdate = z.infer<typeof boardUpdateSchema>

const labelNames = z.array(text(LIMITS.labelName)).max(LIMITS.idsPerTask)

export const taskCreateSchema = z.object({
  title: text(LIMITS.taskTitle),
  labelIds: idList.optional(),
  labelNames: labelNames.optional(),
  personIds: idList.optional(),
})
export type TaskCreate = z.input<typeof taskCreateSchema>

export const taskUpdateSchema = z.object({
  title: text(LIMITS.taskTitle).optional(),
  labelIds: idList.optional(),
  labelNames: labelNames.optional(),
  personIds: idList.optional(),
})
export type TaskUpdate = z.input<typeof taskUpdateSchema>

export const taskMoveSchema = z.object({
  status: statusSchema,
  beforeId: idSchema.optional(),
  afterId: idSchema.optional(),
})
export type TaskMove = z.infer<typeof taskMoveSchema>

export const taskRestoreSchema = z.object({
  boardId: idSchema.optional(),
})
export type TaskRestore = z.infer<typeof taskRestoreSchema>

export const labelCreateSchema = z.object({
  name: text(LIMITS.labelName),
  color: colorSchema,
})
export const labelUpdateSchema = labelCreateSchema.partial()
export const personCreateSchema = z.object({
  name: text(LIMITS.personName),
  color: colorSchema,
})
export const personUpdateSchema = personCreateSchema.partial()
export type LabelCreate = z.infer<typeof labelCreateSchema>
export type LabelUpdate = z.infer<typeof labelUpdateSchema>
export type PersonCreate = z.infer<typeof personCreateSchema>
export type PersonUpdate = z.infer<typeof personUpdateSchema>

// API responses

export type BoardView = {
  board: Board
  tasks: Task[]
  labels: Label[]
  people: Person[]
}

export type TaskMoveResult = {
  task: Task
  /** New positions of the whole column when the server had to renumber it. */
  positions?: Record<string, number>
}

export type TrashItem = {
  task: Task
  board: Pick<Board, 'id' | 'title' | 'archivedAt'>
}

export type Changes = {
  revision: string
  changed: boolean
}

/** Stable error codes (RFC 9457 `code` extension). The UI translates them. */
export const ERROR_CODES = [
  'validation_failed',
  'not_found',
  'method_not_allowed',
  'board_not_found',
  'task_not_found',
  'label_not_found',
  'person_not_found',
  'board_archived',
  'board_not_archived',
  'task_deleted',
  'task_not_deleted',
  'restore_target_required',
  'label_name_taken',
  'invalid_neighbor',
  'version_mismatch',
  'if_match_required',
  'unsupported_media_type',
  'origin_not_allowed',
  'invalid_import',
  'storage_unavailable',
  'internal_error',
] as const
export type ErrorCode = typeof ERROR_CODES[number]

export type Problem = {
  type: string
  status: number
  title: string
  code: ErrorCode
  detail?: string
  issues?: { path: string, message: string }[]
  current?: unknown
}
