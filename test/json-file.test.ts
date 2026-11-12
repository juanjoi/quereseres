import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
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
    expect(saved.schemaVersion).toBe(1)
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
    await service.importData({ schemaVersion: 1, boards: [], tasks: [], labels: [], people: [], events: [] })
    const files = await readdir(dir)
    expect(files.some(file => file.endsWith('.pre-import'))).toBe(true)
    expect(service.listBoards()).toHaveLength(0)
  })

  it('refuses files from a newer schema version', async () => {
    await writeFile(join(dir, 'quereseres.json'), JSON.stringify({ schemaVersion: 99 }))
    await expect(JsonFileStore.open(dir)).rejects.toThrow('newer')
  })
})
