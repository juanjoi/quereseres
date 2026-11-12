import { SCHEMA_VERSION } from '#shared/schemas'

type Migration = (data: Record<string, unknown>) => Record<string, unknown>

/**
 * Migrations from each schema version to the next one. The key is the source
 * version: `migrations[1]` turns version 1 into version 2.
 */
const migrations: Record<number, Migration> = {}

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
