import { SCHEMA_VERSION } from '#shared/schemas'

type Migration = (data: Record<string, unknown>) => Record<string, unknown>

/**
 * Migrations from each schema version to the next one. The key is the source
 * version: `migrations[1]` turns version 1 into version 2.
 */
const migrations: Record<number, Migration> = {
  // 1 → 2: no more archived boards nor trash. Archived boards come back as
  // ordinary boards; tasks in the trash are deleted with their history, and
  // the trash events go from the history of the rest.
  1: (data) => {
    type Row = Record<string, unknown>
    const rows = (key: string) => (Array.isArray(data[key]) ? data[key] as Row[] : [])
    const trashed = new Set(rows('tasks').filter(task => task.deletedAt).map(task => task.id))
    return {
      ...data,
      boards: rows('boards').map(({ archivedAt: _archivedAt, ...board }) => board),
      tasks: rows('tasks').filter(task => !trashed.has(task.id)).map(({ deletedAt: _deletedAt, ...task }) => task),
      events: rows('events').filter(event => !trashed.has(event.taskId) && event.type !== 'deleted' && event.type !== 'restored'),
    }
  },
}

/** Brings raw data up to the current schema version. */
export function migrate(raw: Record<string, unknown>): { data: Record<string, unknown>, migrated: boolean } {
  let data = raw
  let version = typeof data.schemaVersion === 'number' ? data.schemaVersion : 0
  if (version > SCHEMA_VERSION) {
    throw new Error(`Data schema version ${version} is newer than supported (${SCHEMA_VERSION})`)
  }
  const migrated = version < SCHEMA_VERSION
  while (version < SCHEMA_VERSION) {
    const step = migrations[version]
    if (!step) throw new Error(`No migration from schema version ${version}`)
    data = { ...step(data), schemaVersion: version + 1 }
    version++
  }
  return { data, migrated }
}
