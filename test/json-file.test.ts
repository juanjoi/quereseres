import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SCHEMA_VERSION } from '../shared/schemas'
import { Service } from '../server/domain/service'
import { JsonFileStore } from '../server/storage/json-file'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'quereseres-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('JsonFileStore', () => {
  it('creates an empty file and persists every write', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.createBoard({ title: 'Casa' })

    const saved = JSON.parse(await readFile(join(dir, 'quereseres.json'), 'utf8'))
    expect(saved.schemaVersion).toBe(SCHEMA_VERSION)
    expect(saved.boards).toHaveLength(1)

    const reopened = new Service(await JsonFileStore.open(dir))
    expect(reopened.listBoards()).toHaveLength(1)
  })

  it('keeps the previous version as a backup and leaves no temporary file', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.createBoard({ title: 'Uno' })
    await service.createBoard({ title: 'Dos' })

    const backup = JSON.parse(await readFile(join(dir, 'quereseres.json.bak'), 'utf8'))
    expect(backup.boards).toHaveLength(1)
    expect(await readdir(dir)).not.toContain('quereseres.json.tmp')
  })

  it('serializes concurrent writes', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await Promise.all(Array.from({ length: 20 }, (_, i) => service.createBoard({ title: `Panel ${i}` })))
    const reopened = new Service(await JsonFileStore.open(dir))
    expect(reopened.listBoards()).toHaveLength(20)
  })

  it('does not persist a failed write', async () => {
    const store = await JsonFileStore.open(dir)
    await expect(store.write((data) => {
      data.boards.push({ id: 'x' } as never)
      throw new Error('boom')
    })).rejects.toThrow('boom')
    const reopened = new Service(await JsonFileStore.open(dir))
    expect(reopened.listBoards()).toHaveLength(0)
  })

  it('keeps a dated copy before importing', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.createBoard({ title: 'Casa' })
    await service.importData({ schemaVersion: SCHEMA_VERSION, boards: [], tasks: [], labels: [], people: [], events: [] })
    const files = await readdir(dir)
    expect(files.some(file => file.endsWith('.pre-import'))).toBe(true)
    expect(service.listBoards()).toHaveLength(0)
  })

  it('migrates version 1: archived boards come back and the trash is deleted', async () => {
    const at = '2026-11-12T10:00:00.000Z'
    const ids = { board: '01KAAAAAAAAAAAAAAAAAAAAAA0', archived: '01KAAAAAAAAAAAAAAAAAAAAAA1', live: '01KAAAAAAAAAAAAAAAAAAAAAA2', trashed: '01KAAAAAAAAAAAAAAAAAAAAAA3' }
    const board = (id: string, archivedAt: string | null) => ({ id, title: id, createdAt: at, updatedAt: at, archivedAt, version: 1 })
    const task = (id: string, deletedAt: string | null) => ({
      id, boardId: ids.board, title: id, status: 'TODO', position: 1024, labelIds: [], personIds: [],
      createdAt: at, updatedAt: at, statusChangedAt: at, deletedAt, version: 1,
    })
    const event = (n: number, taskId: string, type: string) => ({ id: `01KBBBBBBBBBBBBBBBBBBBBBB${n}`, taskId, type, occurredAt: at })
    await writeFile(join(dir, 'quereseres.json'), JSON.stringify({
      schemaVersion: 1,
      boards: [board(ids.board, null), board(ids.archived, at)],
      tasks: [task(ids.live, null), task(ids.trashed, at)],
      labels: [],
      people: [],
      events: [event(1, ids.live, 'created'), event(2, ids.live, 'deleted'), event(3, ids.live, 'restored'), event(4, ids.trashed, 'created')],
    }))

    const service = new Service(await JsonFileStore.open(dir))
    const data = service.exportData()
    expect(data.schemaVersion).toBe(2)
    expect(data.boards.map(b => b.id)).toEqual([ids.board, ids.archived])
    expect(data.boards.every(b => !('archivedAt' in b))).toBe(true)
    expect(data.tasks.map(t => t.id)).toEqual([ids.live])
    expect(data.tasks.every(t => !('deletedAt' in t))).toBe(true)
    expect(data.events.map(e => e.type)).toEqual(['created'])
    expect((await readdir(dir)).some(file => file.endsWith('.pre-migration'))).toBe(true)
  })

  it('refuses files from a newer schema version', async () => {
    await writeFile(join(dir, 'quereseres.json'), JSON.stringify({ schemaVersion: 99 }))
    await expect(JsonFileStore.open(dir)).rejects.toThrow('newer')
  })
})
